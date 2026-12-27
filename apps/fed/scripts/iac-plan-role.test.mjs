// The plan role runs on pull request refs, so a write action in its policy, or a wider trust, would hand
// infrastructure access to any pushed branch. Nothing in AWS or Terraform reports either: the role is
// applied by hand from these files (ADR-0013, *The trust root outside Terraform*).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const read = (name) =>
  JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../docs', name), 'utf8'));

describe('the plan role', () => {
  it('allows reads only, by an explicit verb on every action', () => {
    const { Statement } = read('iac-plan-policy.json');
    const actions = Statement.flatMap((s) => s.Action);
    expect(actions.length).toBeGreaterThan(0);
    expect(actions.filter((a) => !/^[a-z0-9]+:(Get|List|Describe|View)[A-Za-z]*\*?$/.test(a))).toEqual([]);
    expect(Statement.some((s) => 'NotAction' in s || 'NotResource' in s)).toBe(false);
  });

  it('reads only the services that iac/ manages', () => {
    const services = read('iac-plan-policy.json').Statement.flatMap((s) => s.Action).map((a) => a.split(':')[0]);
    expect([...new Set(services)].sort()).toEqual(
      ['acm', 'budgets', 'cloudfront', 'iam', 'route53', 's3', 'ssm', 'sts'],
    );
  });

  it('cannot read the objects in the site bucket', () => {
    const actions = read('iac-plan-policy.json').Statement.flatMap((s) => s.Action);
    expect(actions.filter((a) => /^s3:Get(O|\*)/i.test(a))).toEqual([]);
  });

  // The infra role's trust is held here too: the owner applies it by hand from its file, for the same reason.
  it.each([
    ['iac-plan-trust.json', 'pull_request'],
    ['iac-deploy-trust.json', 'environment:production'],
  ])('%s trusts one exact subject of this repository: %s', (file, context) => {
    const { Statement } = read(file);
    expect(Statement).toHaveLength(1);
    expect(Statement[0].Condition).toEqual({
      StringEquals: {
        'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
        'token.actions.githubusercontent.com:sub':
          `repo:tedeuxx@29521634/tadeumendonca-io@1271693722:${context}`,
      },
    });
  });
});
