# The plan role (`github-actions-tadeumendonca-io-plan`)

The read-only role that `iac`'s `terraform-plan` assumes on pull requests (#875). It is separate from the
infra role, which can write and which `terraform-apply` assumes.

- `iac-plan-policy.json` is the desired permission policy, `tadeumendonca-iac-plan`: the reads Terraform's
  refresh makes over `iac/`, and no write.
- `iac-plan-trust.json` is the desired trust policy. It accepts one subject, a pull request job of this
  repository that declares no GitHub Environment, by the immutable IDs ADR-0013 requires. A job on a pushed
  branch with no pull request is refused.

Both are part of the trust root outside Terraform (ADR-0013): the owner applies them by hand, so the
pipeline cannot widen its own access. AWS is the source of truth for what is attached.

Every plan proves the permissions again: an `AccessDenied` names the missing read. A module or provider
upgrade can add one.

## Creating it (owner)

From the root of an up-to-date checkout of `main`, validate the policy first. Continue only if `findings` is
empty: the command exits without an error even when it reports some.

```
aws accessanalyzer validate-policy --region us-east-1 --policy-type IDENTITY_POLICY \
  --policy-document file://docs/iac-plan-policy.json
```

Then create the policy and the role:

```
aws iam create-policy --policy-name tadeumendonca-iac-plan \
  --policy-document file://docs/iac-plan-policy.json

aws iam create-role --role-name github-actions-tadeumendonca-io-plan \
  --assume-role-policy-document file://docs/iac-plan-trust.json

aws iam attach-role-policy --role-name github-actions-tadeumendonca-io-plan \
  --policy-arn arn:aws:iam::858049036700:policy/tadeumendonca-iac-plan
```

Store the role ARN as the repository secret `AWS_INFRA_PLAN_OIDC_ROLE_ARN`. The job declares no environment, so
an environment secret would never reach it.

To change the trust of an existing role:

```
aws iam update-assume-role-policy --role-name github-actions-tadeumendonca-io-plan \
  --policy-document file://docs/iac-plan-trust.json
```

## Changing the policy later

If a plan stops on an `AccessDenied`, add the read it names to `iac-plan-policy.json`, merge, then follow
the commands of *Applying a new version* in `iac-deploy-policy.md` with this policy's name and file. For this
policy the proof is the plan itself: re-run it on the pull request that failed.

## Removing it

First point `iac.yml` at another role, or every plan fails. Then `detach-role-policy`, `delete-role` and
`delete-policy` undo the steps above.
