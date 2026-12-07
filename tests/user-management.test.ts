import test from 'node:test';
import assert from 'node:assert/strict';
import { createUserSchema, departmentSchema, updateUserSchema } from '../src/lib/validation';

const base = {
  username: 'new.user',
  fullName: 'Pengguna Baru',
  role: 'user',
  departmentId: null,
  accessGroupId: null,
};

test('User creation requires an initial password and permits department and access group choices', () => {
  assert.deepEqual(createUserSchema.parse({ ...base, password: 'secret-123' }), {
    ...base,
    password: 'secret-123',
  });
  assert.equal(createUserSchema.safeParse({ ...base, password: '' }).success, false);
  assert.equal(
    createUserSchema.safeParse({ ...base, password: 'secret-123', role: 'owner' }).success,
    false,
  );
  assert.equal(
    createUserSchema.safeParse({ ...base, password: 'secret-123', departmentId: 'invalid' })
      .success,
    false,
  );
  assert.equal(
    createUserSchema.safeParse({ ...base, password: 'secret-123', password_hash: 'unsafe' })
      .success,
    false,
  );
});

test('Editing permits unchanged password but rejects weak resets and invalid status', () => {
  assert.equal(
    updateUserSchema.safeParse({ ...base, password: '', isActive: false }).success,
    true,
  );
  assert.equal(
    updateUserSchema.safeParse({ ...base, password: 'abc', isActive: true }).success,
    false,
  );
  assert.equal(
    updateUserSchema.safeParse({ ...base, password: '', isActive: 'false' }).success,
    false,
  );
});

test('New departments require a name and accept an optional description', () => {
  assert.deepEqual(departmentSchema.parse({ name: ' IT ', description: '' }), {
    name: 'IT',
    description: '',
  });
  assert.equal(departmentSchema.safeParse({ name: ' ', description: '' }).success, false);
});
