# IAM layer — owned by /infrastructure/iam.
# GitHub OIDC deploy roles for the api + fed repos: a scoped deploy policy (iam-policy submodule)
# + an OIDC-assumable role (iam-assumable-role-with-oidc) each, with the role ARNs published to SSM.
# Trust = the pre-existing GitHub OIDC provider (landing zone), and one exact immutable OIDC subject,
# repo:<org>@<org_id>/<repo>@<repo_id>:environment:production (#888) — see local.github_oidc_sub.
# The iac repo's own deploy role is bootstrapped out-of-band (not here); its managed policy
# (tadeumendonca-iac-deploy) is likewise applied by hand and scoped per-ARN — the Iam* grants are
# split by resource type (roles / policies / oidc-provider / list) so the role can only touch the
# fed role and policies it manages, never rewrite its own trust or the policy that constrains it.
# That document and its apply runbook live in docs/iac-deploy-policy.md (AWS is the source of truth
# for what is attached; the JSON there is the source of truth for what should be).

locals {
  account = data.aws_caller_identity.current.account_id
  # ARN fragments — scope every statement to specific resources (least privilege).
  fed_bucket_arn = "arn:aws:s3:::${local.account}-${var.project}-fed-${var.environment}"
  ssm_env_arn    = "arn:aws:ssm:${var.aws_region}:${local.account}:parameter/${var.environment}/*"

  # GitHub now emits an IMMUTABLE OIDC subject that embeds the org + repo numeric IDs
  # (repo:<org>@<org_id>/<repo>@<repo_id>:<context>). The plain repo:<org>/<repo>:* no longer
  # matches, so trust conditions must use the ID form. The IDs are stable across repo renames —
  # pinning them (vs a @* wildcard) keeps the immutable-subject guarantee: a deleted/recreated
  # repo of the same name gets a new ID and can't assume the role.
  github_org_id  = "29521634"   # tedeuxx
  github_repo_id = "1271693722" # tadeumendonca-io
  # The context is the GitHub Environment `production`, which accepts only `main`. It is written literally:
  # var.environment is `staging`, and it names AWS resources, not the GitHub Environment.
  github_oidc_sub = "repo:${var.github_org}@${local.github_org_id}/${var.project}-io@${local.github_repo_id}:environment:production"
}

# fed deploy policy — site sync to the fed bucket, CloudFront invalidation, SSM read.
module "policy_fed_deploy" {
  source  = "terraform-aws-modules/iam/aws//modules/iam-policy"
  version = "~> 5.0"

  name        = "${var.project}-fed-deploy-${var.environment}"
  description = "GitHub Actions deploy policy for ${var.project}-fed (${var.environment})."

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "SiteObjects"
        Effect   = "Allow"
        Action   = ["s3:PutObject", "s3:DeleteObject"]
        Resource = "${local.fed_bucket_arn}/*"
      },
      {
        Sid      = "SiteList"
        Effect   = "Allow"
        Action   = ["s3:ListBucket"]
        Resource = local.fed_bucket_arn
      },
      {
        Sid      = "CloudFrontInvalidation"
        Effect   = "Allow"
        Action   = ["cloudfront:CreateInvalidation"]
        Resource = "arn:aws:cloudfront::${local.account}:distribution/*"
      },
      {
        Sid      = "ReadConfigBus"
        Effect   = "Allow"
        Action   = ["ssm:GetParameter", "ssm:GetParameters", "ssm:GetParametersByPath"]
        Resource = local.ssm_env_arn
      },
    ]
  })
}

module "oidc_fed" {
  source  = "terraform-aws-modules/iam/aws//modules/iam-assumable-role-with-oidc"
  version = "~> 5.0"

  create_role = true
  # Repo-scoped name (single env, so no -staging suffix): github-actions-tadeumendonca-io-fed.
  role_name                      = "github-actions-${var.project}-io-fed"
  provider_url                   = "token.actions.githubusercontent.com"
  oidc_fully_qualified_audiences = ["sts.amazonaws.com"]
  # One subject, matched whole (StringEquals): only a job that declares `environment: production` gets in,
  # and `deploy-app` in deploy.yml is that job. A wildcard here would let a job on any pushed branch publish
  # the site (ADR-0013, *The site deploy role trusts one subject too*). iac-site-role.test.mjs holds it.
  oidc_fully_qualified_subjects = [local.github_oidc_sub]
  role_policy_arns              = [module.policy_fed_deploy.arn]
}

# SSM config bus — app repos read AWS_OIDC_ROLE_ARN at deploy (never a rotatable secret).
resource "aws_ssm_parameter" "fed_role_arn" {
  name  = "/${var.environment}/iam/github-actions-fed-role-arn"
  type  = "String"
  value = module.oidc_fed.iam_role_arn
}
