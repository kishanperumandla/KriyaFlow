import { deviceKV } from '../storage/kv';
import { PracticeRepo } from '../storage/practiceRepo';
import { SessionStore } from '../storage/sessionStore';
import { HistoryStore } from '../storage/history';

export const practiceRepo = new PracticeRepo(deviceKV);
export const sessionStore = new SessionStore(deviceKV);
export const historyStore = new HistoryStore(deviceKV);
