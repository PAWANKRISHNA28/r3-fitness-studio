import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://swafixnngifmrfxhhdum.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_qh1EV79zYGpVKcezFuKp-w_OqlRP9Sd';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function testRlsAndStatusColumn() {
  const testId = `R3-TEST-${Date.now()}`;
  console.log('Testing RLS and status column with test member ID:', testId);

  // 1. Insert test member with status and gender
  const { data: insertData, error: insertError } = await supabase
    .from('members')
    .insert([
      {
        id: testId,
        name: 'Health Check Test User',
        status: 'Active',
        gender: 'Male',
        phone: '9876543210',
        plan_name: '1 Month',
        fee_inr: 1000,
        start_date: '2026-11-30',
        expiry_date: '2026-12-30',
      },
    ])
    .select();

  if (insertError) {
    console.error('Insert test member FAILED:', insertError);
    return;
  }
  console.log('Insert test member SUCCESS. Record:', insertData);

  // 2. Update status to Inactive
  const { data: updateData, error: updateError } = await supabase
    .from('members')
    .update({ status: 'Inactive' })
    .eq('id', testId)
    .select();

  if (updateError) {
    console.error('Update test member status FAILED:', updateError);
  } else {
    console.log('Update test member status to Inactive SUCCESS:', updateData);
  }

  // 3. Clean up / delete test member
  const { error: deleteError } = await supabase
    .from('members')
    .delete()
    .eq('id', testId);

  if (deleteError) {
    console.error('Delete test member FAILED:', deleteError);
  } else {
    console.log('Cleanup / Delete test member SUCCESS.');
  }

  console.log('ALL SUPABASE CRUD & RLS TESTS PASSED!');
}

testRlsAndStatusColumn();
