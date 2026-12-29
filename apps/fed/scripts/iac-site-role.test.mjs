// The site deploy role publishes what readers see. A branch carries its own workflow files, so a trust wider
// than the one subject below lets a job on any pushed branch change the site without a merge, and no plan or
// run turns red for it (ADR-0013, *The site deploy role trusts one subject too*). That `deploy-app` declares
// `environment: production` is held by deploy-workflow.test.mjs.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

// Comments are dropped first: they name the inputs and subjects this file refuses.
const read = (name) =>
  readFileSync(resolve(import.meta.dirname, '../../../iac', name), 'utf8').replace(/^\s*#.*$/gm, '');

const iam = read('iam.tf');
const oidc = iam.match(/^module "oidc_fed" \{$([\s\S]*?)^\}$/m)?.[1] ?? '';

const value = (text, name) => text.match(new RegExp(`^\\s*${name}\\s*=\\s*"([^"]*)"`, 'm'))?.[1];
const variable = (name) =>
  value(read('env/stg.tfvars'), name) ??
  value(read('variables.tf').match(new RegExp(`^variable "${name}" \\{$([\\s\\S]*?)^\\}$`, 'm'))?.[1] ?? '', 'default');

describe('the site deploy role', () => {
  it('passes the module no input that could widen its trust', () => {
    // A closed list, so that the wildcard input, a second provider or a self-assume statement all fail here.
    const inputs = [...oidc.matchAll(/^ {2}(\w+)\s*=/gm)].map((m) => m[1]).sort();
    expect(inputs).toEqual([
      'create_role',
      'oidc_fully_qualified_audiences',
      'oidc_fully_qualified_subjects',
      'provider_url',
      'role_name',
      'role_policy_arns',
      'source',
      'version',
    ]);
  });

  it('trusts one exact subject of this repository: environment:production', () => {
    expect(oidc).toMatch(/^ {2}oidc_fully_qualified_subjects\s*=\s*\[local\.github_oidc_sub\]$/m);
    // The audience is the other half of the condition: empty, it accepts a token minted for any service.
    expect(oidc).toMatch(/^ {2}oidc_fully_qualified_audiences\s*=\s*\["sts\.amazonaws\.com"\]$/m);
    const subject = value(iam, 'github_oidc_sub')?.replace(/\$\{(local|var)\.(\w+)\}/g, (_, scope, name) =>
      scope === 'local' ? value(iam, name) : variable(name),
    );
    expect(subject).toBe('repo:tedeuxx@29521634/tadeumendonca-io@1271693722:environment:production');
  });
});
