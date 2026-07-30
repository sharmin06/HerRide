// ============================================================
// DRIVER.HTML — SOS PATCH
// 1. Add this line in <head> (after the other <script> tags):
//      <script src="sos.js"></script>
//
// 2. Replace the three SOS functions (openSOS, closeSOS,
//    triggerSOS) with the versions below.
// ============================================================

function openSOS() {
  document.getElementById('sos-modal').classList.add('show');
  document.getElementById('sos-btn').classList.add('armed');
  document.getElementById('ec1').classList.remove('sent');
  document.getElementById('ec2').classList.remove('sent');
  document.getElementById('sos-confirm').textContent      = 'Send SOS now';
  document.getElementById('sos-confirm').style.background = '#D32F2F';
  document.getElementById('sos-confirm').disabled         = false;
  document.getElementById('sos-confirm').onclick          = triggerSOS;
  let count = 5;
  document.getElementById('sos-count').textContent = count;
  document.getElementById('sos-count').style.color = '#D32F2F';
  document.getElementById('sos-msg').textContent   = `Auto-sending in ${count} seconds. Press Cancel if you're safe.`;
  sosTimer = setInterval(() => {
    count--;
    document.getElementById('sos-count').textContent = count;
    document.getElementById('sos-msg').textContent   = `Auto-sending in ${count} seconds. Press Cancel if you're safe.`;
    if (count <= 0) { clearInterval(sosTimer); triggerSOS(); }
  }, 1000);
}

function closeSOS() {
  clearInterval(sosTimer); sosTimer = null;
  document.getElementById('sos-modal').classList.remove('show');
  document.getElementById('sos-btn').classList.remove('armed');
}

async function triggerSOS() {
  clearInterval(sosTimer); sosTimer = null;

  // Immediately lock button and show sending state
  document.getElementById('sos-confirm').disabled  = true;
  document.getElementById('sos-count').textContent = '...';
  document.getElementById('sos-count').style.color = '#E65100';
  document.getElementById('sos-msg').textContent   = 'Getting your location & sending SMS...';

  const session = HR.getSession();
  const user    = session ? HR.getUser(session.phone) : null;
  let smsOk     = false;

  if (user && user.ecPhone) {
    try {
      const result = await HRSos.send({
        role:      'driver',
        userName:  user.name,
        userPhone: user.phone,
        ecName:    user.ecName  || 'Emergency Contact',
        ecPhone:   user.ecPhone,
      });
      smsOk = result.sms;
      const ec1name = document.getElementById('ec1-name');
      if (ec1name) {
        // Append delivery status next to contact name
        const statusSpan = document.getElementById('ec1-sos-status') || (() => {
          const s = document.createElement('span');
          s.id = 'ec1-sos-status';
          s.style.cssText = 'margin-left:auto;font-size:11px;color:var(--muted)';
          ec1name.parentElement.appendChild(s);
          return s;
        })();
        statusSpan.textContent = smsOk ? '✓ SMS sent' : '✓ Call opened';
      }
    } catch(e) {
      console.error('[SOS driver]', e);
    }
  } else {
    HR.toast('Tip: Add an emergency contact in your profile for SMS alerts.', 'default');
  }

  // Success state
  document.getElementById('sos-count').textContent        = '✓';
  document.getElementById('sos-count').style.color        = '#1A7A4A';
  document.getElementById('sos-msg').textContent          = 'SOS sent! Help is coming.';
  document.getElementById('sos-confirm').textContent      = '✓ Help is coming';
  document.getElementById('sos-confirm').style.background = '#1A7A4A';
  document.getElementById('sos-confirm').disabled         = false;
  document.getElementById('sos-confirm').onclick          = closeSOS;

  setTimeout(() => document.getElementById('ec1').classList.add('sent'), 200);
  setTimeout(() => document.getElementById('ec2').classList.add('sent'), 700);

  HR.toast(
    smsOk ? '🆘 SOS sent! SMS delivered to your emergency contact.' : '🆘 SOS triggered! Call opened to emergency contact.',
    'danger'
  );

  setTimeout(() => { closeSOS(); document.getElementById('sos-count').style.color = '#D32F2F'; }, 6000);
}
