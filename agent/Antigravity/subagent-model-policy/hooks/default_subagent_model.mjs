import fs from 'node:fs';

const DEFAULT_MODEL = 'Gemini Hydrogen (High)';

function allow(overwrite) {
  const result = overwrite
    ? { decision: 'allow', overwrite }
    : { decision: 'allow' };
  process.stdout.write(JSON.stringify(result));
}

try {
  const raw = fs.readFileSync(0, 'utf8').trim();
  if (!raw) {
    allow();
    process.exit(0);
  }

  const payload = JSON.parse(raw);
  const args = payload?.toolCall?.args;
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    allow();
    process.exit(0);
  }

  const hasPascalKey = Object.prototype.hasOwnProperty.call(args, 'Model');
  const hasLowerKey = Object.prototype.hasOwnProperty.call(args, 'model');
  const key = hasPascalKey ? 'Model' : (hasLowerKey ? 'model' : 'Model');
  const current = args[key];

  const isUnsetOrInherit =
    current === undefined ||
    current === null ||
    (typeof current === 'string' &&
      (current.trim() === '' || current.trim().toLowerCase() === 'inherit'));

  if (isUnsetOrInherit) {
    allow({ [key]: DEFAULT_MODEL });
  } else {
    allow();
  }
} catch {
  allow();
}
