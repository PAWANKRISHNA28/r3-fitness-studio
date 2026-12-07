import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://swafixnngifmrfxhhdum.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_qh1EV79zYGpVKcezFuKp-w_OqlRP9Sd';

console.log('Testing connection to Supabase:', SUPABASE_URL);

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function runHealthCheck() {
  const results = {};

  // 1. Check studio_settings
  try {
    const { data, error } = await supabase.from('studio_settings').select('*').limit(1);
    if (error) {
      results.studio_settings = { ok: false, error: error.message };
    } else {
      results.studio_settings = { ok: true, rowCount: data.length, sample: data[0] };
    }
  } catch (err) {
    results.studio_settings = { ok: false, error: err.message };
  }

  // 2. Check members table & status column
  try {
    const { data, error, count } = await supabase.from('members').select('*', { count: 'exact' }).limit(5);
    if (error) {
      results.members = { ok: false, error: error.message };
    } else {
      const sample = data[0] || null;
      const hasStatus = sample ? ('status' in sample) : 'empty table';
      const hasGender = sample ? ('gender' in sample) : 'empty table';
      results.members = {
        ok: true,
        count,
        hasStatus,
        hasGender,
        sampleStatus: sample ? sample.status : null,
        sampleGender: sample ? sample.gender : null,
      };
    }
  } catch (err) {
    results.members = { ok: false, error: err.message };
  }

  // 3. Check payment_receipts
  try {
    const { data, error, count } = await supabase.from('payment_receipts').select('*', { count: 'exact' }).limit(1);
    if (error) {
      results.payment_receipts = { ok: false, error: error.message };
    } else {
      results.payment_receipts = { ok: true, count };
    }
  } catch (err) {
    results.payment_receipts = { ok: false, error: err.message };
  }

  // 4. Check reminder_logs
  try {
    const { data, error, count } = await supabase.from('reminder_logs').select('*', { count: 'exact' }).limit(1);
    if (error) {
      results.reminder_logs = { ok: false, error: error.message };
    } else {
      results.reminder_logs = { ok: true, count };
    }
  } catch (err) {
    results.reminder_logs = { ok: false, error: err.message };
  }

  console.log('RESULTS:', JSON.stringify(results, null, 2));
}

runHealthCheck();
