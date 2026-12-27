# The IaC deploy policy (`tadeumendonca-iac-deploy`)

`iac-deploy-policy.json` is the desired document for the managed policy
`arn:aws:iam::858049036700:policy/tadeumendonca-iac-deploy`, attached to the infra OIDC role
(`AWS_INFRA_OIDC_ROLE_ARN`) that GitHub Actions assumes to run the deploy's `terraform-apply`. The
pull request plan has a role of its own, with reads only: [`iac-plan-role.md`](./iac-plan-role.md).

## Who can assume it

`iac-deploy-trust.json` is the desired trust of the infra role, applied by hand like the policy. It accepts one
subject, a job in the GitHub Environment `production`, and that environment accepts only `main`. Save the
current trust first: it is the way back.

```
aws iam get-role --role-name github-actions-tadeumendonca-io-infra \
  --query Role.AssumeRolePolicyDocument --output json > ~/previous-trust.json
aws iam update-assume-role-policy --role-name github-actions-tadeumendonca-io-infra \
  --policy-document file://docs/iac-deploy-trust.json
```

Two different facts need two proofs:

- **Nothing else gets in.** Run `get-role` again and compare it with `docs/iac-deploy-trust.json`. A green apply does
  not show this, because a wider trust also accepts `production`.
- **`production` still gets in.** The next `terraform-apply` shows it.

If AWS refuses that apply, `deploy-app` does not run after it and the site stays as it was. Apply
`~/previous-trust.json` the same way, then re-run the failed jobs of that same run: the version is already tagged,
and the next merge compares only with that tag.

## Why it is applied out-of-band (not in `iac/`)

This is the policy of the role that *runs* Terraform. Terraform cannot bootstrap its own permissions —
the role must already be able to read/write AWS before the first `apply`. So this one policy is applied
by hand (owner, via the CLI below); everything else it grants is what lets `iac/` manage the rest. The
JSON here is the source of truth for what *should* be attached; AWS is the source of truth for what *is*.

## Least privilege — and the one asymmetry to know

Every statement is scoped to concrete ARNs. The `Iam*` statements are the sharp edge: they are split by
resource type so the role can only touch the IAM entities `iac/iam.tf` actually manages —

- **`IamRoles`** → `role/github-actions-tadeumendonca-io-fed` (the one managed role; the name is
  env-independent). Exact ARN, *not* a `github-actions-tadeumendonca-*` wildcard: the wildcard would also
  match the infra role itself, letting it rewrite or delete its own trust — a self-escalation path.
- **`IamPolicies`** → `policy/tadeumendonca-fed-deploy-*` (covers the staging + production names). *Not*
  `tadeumendonca-*`: that would match `tadeumendonca-iac-deploy` itself, letting the role rewrite the very
  policy that constrains it.
- **`IamOidcProvider`** → the specific `oidc-provider/token.actions.githubusercontent.com`.
- **`IamList`** → `iam:ListRoles`, `iam:ListOpenIDConnectProviders` on `*` — list APIs have no
  resource-level form, so `*` is the tightest possible.

**The proof asymmetry (this is what has bitten this policy repeatedly):** no pull request exercises this policy.
Since #875, `iac`'s `terraform-plan` assumes the plan role, which has a policy of its own. The *read* path
(Get/List) of these actions is first exercised by the next `terraform-apply`, during its refresh. The *write*
path (Create/Update/Delete/Tag/Attach) runs only when that apply mutates the fed role/policy. To keep the write path safe without being able to prove it here, the **action set is left
complete** — this change tightens only the *Resource*, never removes an action. A future `apply` that adds
or changes a fed IAM resource is where a missing action would surface (AccessDenied names it exactly);
that is the moment to widen, not on a guess.

## Applying a new version (owner)

AWS keeps at most **5** versions per policy. If full, free a slot first (the CI role is denied
`DeletePolicyVersion` by the guard, so this is yours):

```
# inspect versions; note the current default (for rollback) and pick a stale non-default to remove
aws iam list-policy-versions --policy-arn arn:aws:iam::858049036700:policy/tadeumendonca-iac-deploy

# free a slot if at 5/5
aws iam delete-policy-version --policy-arn arn:aws:iam::858049036700:policy/tadeumendonca-iac-deploy --version-id vN

# apply this file as the new default
aws iam create-policy-version --policy-arn arn:aws:iam::858049036700:policy/tadeumendonca-iac-deploy \
  --policy-document file://docs/iac-deploy-policy.json --set-as-default
```

Then prove the read path. A green plan on a pull request does not: it uses the plan role. The first proof is the
next `terraform-apply`, which runs on a merge that changes `iac/` or `deploy.yml`; read its log. A red
`AccessDenied` names any over-tightened action, and `deploy-app` does not run after it; roll back with:

```
aws iam set-default-policy-version --policy-arn arn:aws:iam::858049036700:policy/tadeumendonca-iac-deploy --version-id <previous-default>
```
