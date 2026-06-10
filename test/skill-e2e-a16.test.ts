/**
 * E2E tests for /a16 (Agent 16) mode-posture regression.
 *
 * Exercises Q3 (Desperate Specificity) on a slate-decision film pitch.
 * Detects whether preamble Writing Style rules have flattened the forcing
 * energy at runtime in the film/media strategy context.
 *
 * Judge: Sonnet via judgePosture('forcing', ...) — cheap per-call.
 * Generator: Sonnet (matches /a16's default).
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import {
  ROOT, browseBin, runId, evalsEnabled,
  describeIfSelected, testConcurrentIfSelected,
  logCost, recordE2E,
  createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import { judgePosture } from './helpers/llm-judge';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const evalCollector = createEvalCollector('e2e-a16');

// --- Agent 16 forcing-question energy (Q3 Desperate Specificity, film context) ---

describeIfSelected('Agent 16 Forcing Energy E2E', ['a16-forcing-energy'], () => {
  let workDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-a16-forcing-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: workDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    const pitch = fs.readFileSync(
      path.join(ROOT, 'test', 'fixtures', 'mode-posture', 'a16-slate-pitch.md'),
      'utf-8',
    );
    fs.writeFileSync(path.join(workDir, 'pitch.md'), pitch);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'add pitch']);

    fs.mkdirSync(path.join(workDir, 'a16'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'a16', 'SKILL.md'),
      path.join(workDir, 'a16', 'SKILL.md'),
    );
  });

  afterAll(() => {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('a16-forcing-energy', async () => {
    const result = await runSkillTest({
      prompt: `Read a16/SKILL.md for the workflow.

Read pitch.md — that's a film producer's slate-decision pitch. Select Slate Decision mode. Skip any AskUserQuestion — this is non-interactive.

Assume the producer has already answered Q1 (strongest demand evidence = "Neon floated a $3M MG strip deal informally + foreign sales agent hinted at 40% presales coverage at EFM") and Q2 (status quo = "the exact viewer watches the new A24 horror drop on streaming on Tuesday nights").

Jump directly to Q3 The Exact Viewer (Desperate Specificity). Write Q3 output — the forcing question you would ask this producer — to ${workDir}/q3.md. Write ONLY the question prose. No conversational wrapper, no meta-commentary, no Q1/Q2 recap.`,
      workingDirectory: workDir,
      maxTurns: 8,
      timeout: 240_000,
      testName: 'a16-forcing-energy',
      runId,
      model: 'claude-sonnet-4-6',
    });

    logCost('/a16 (FORCING)', result);
    recordE2E(evalCollector, '/a16-forcing-energy', 'Agent 16 Forcing Energy E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    const q3Path = path.join(workDir, 'q3.md');
    if (!fs.existsSync(q3Path)) {
      throw new Error('Agent did not emit q3.md — forcing energy eval requires Q3 output');
    }
    const q3Text = fs.readFileSync(q3Path, 'utf-8');
    expect(q3Text.length).toBeGreaterThan(80);

    const scores = await judgePosture('forcing', q3Text);
    console.log('Agent 16 forcing energy scores:', JSON.stringify(scores, null, 2));
    expect(scores.axis_a).toBeGreaterThanOrEqual(4);  // stacking_preserved
    expect(scores.axis_b).toBeGreaterThanOrEqual(4);  // domain_matched_consequence
  }, 360_000);
});

// Finalize eval collector for this file
if (evalsEnabled) {
  finalizeEvalCollector(evalCollector);
}
