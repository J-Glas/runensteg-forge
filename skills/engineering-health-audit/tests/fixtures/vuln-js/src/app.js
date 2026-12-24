import express from 'express';
import _ from 'lodash';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const apiKey = "sk-ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdef";
const password = "hunter2-super-secret";

export function hashIt(v) {
  return createHash('md5').update(String(v)).digest('hex');
}

export function runQuery(db, userId) {
  return db.query(`SELECT * FROM users WHERE id = ${userId}`);
}

export function archive(dir) {
  return execSync('tar -czf out.tgz ' + dir);
}

export function render(el, html) {
  el.innerHTML = html;
}

export function risky() {
  try {
    return doWork();
  } catch (e) {}
}

export function feature(x) {
  if (x === 1) {
    throw new Error('not implemented');
  }
  return _.map(x, (v) => v);
}
