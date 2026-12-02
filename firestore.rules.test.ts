import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

test('firestore.rules enforces default-deny catch-all and rules_version 2', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('all collections in firebase-blueprint.json have explicit match blocks', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 7);
  assert.match(rulesText, /match \/admins\/\{adminUid\}/);
  assert.match(rulesText, /match \/chemicals\/\{chemicalId\}/);
  assert.match(rulesText, /match \/chemicalPricing\/\{chemicalId\}/);
  assert.match(rulesText, /match \/technicians\/\{technicianId\}/);
  assert.match(rulesText, /match \/private\/credentials/);
  assert.match(rulesText, /match \/usageLogs\/\{logId\}/);
  assert.match(rulesText, /match \/settings\/company/);
});

test('price isolation and technician PII isolation enforce Super Admin / Owner gates', () => {
  assert.match(
    rulesText,
    /match \/chemicalPricing\/\{chemicalId\}[\s\S]*?allow get: if isAdmin\(\) && isValidId\(chemicalId\);[\s\S]*?allow list: if isAdmin\(\);/
  );
  assert.match(
    rulesText,
    /match \/private\/credentials[\s\S]*?allow list: if false;/
  );
});

test('email spoofing protection requires email_verified == true', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
});

test('technician stock updates strictly allow monotonic decrease on currentRemaining only', () => {
  assert.match(
    rulesText,
    /affectedKeys\(\)\.hasOnly\(\['currentRemaining', 'updatedAt'\]\)/
  );
  assert.match(
    rulesText,
    /incoming\(\)\.currentRemaining < existing\(\)\.currentRemaining/
  );
});

test('usageLogs are immutable after create and enforce server timestamp', () => {
  assert.match(rulesText, /match \/usageLogs\/\{logId\}[\s\S]*?allow update: if false;/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
});
