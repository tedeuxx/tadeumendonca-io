# The plan role (`github-actions-tadeumendonca-io-plan`)

The read-only role that `iac`'s `terraform-plan` is to assume on pull requests (#875). It is separate from
the infra role, which can write and will be for `terraform-apply` only once the workflows change. Until then
the plan still uses the infra role.

- `iac-plan-policy.json` is the desired permission policy, `tadeumendonca-iac-plan`: the reads Terraform's
  refresh makes over `iac/`, and no write.
- `iac-plan-trust.json` is the desired trust policy. It accepts one subject, a job of this repository in the
  GitHub Environment `staging`, by the immutable IDs ADR-0013 requires.

Both are part of the trust root outside Terraform (ADR-0013): the owner applies them by hand, so the
pipeline cannot widen its own access. AWS is the source of truth for what is attached.

**Not proven yet:** that a plan completes with these permissions. The first pull request that uses the role
proves it; an `AccessDenied` names the missing read.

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

Store the role ARN in the `staging` GitHub Environment as `AWS_INFRA_PLAN_OIDC_ROLE_ARN`. It is a new name on
purpose: until the workflows change, the plan still reads `AWS_INFRA_OIDC_ROLE_ARN`.

## Changing the policy later

If a plan stops on an `AccessDenied`, add the read it names to `iac-plan-policy.json`, merge, then follow
*Applying a new version* in `iac-deploy-policy.md` with this policy's name and file.

## Removing it

Nothing uses the role until a workflow reads that secret. Before then, `detach-role-policy`, `delete-role` and
`delete-policy` undo the steps above.
