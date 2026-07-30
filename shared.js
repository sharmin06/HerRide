// ===== HER RIDE SHARED STATE & UTILS =====

const HR = {
  // ---- LocalStorage helpers ----
  save(key, val) { try { localStorage.setItem('hr_' + key, JSON.stringify(val)); } catch(e) {} },
  load(key, def = null) { try { const v = localStorage.getItem('hr_' + key); return v ? JSON.parse(v) : def; } catch(e) { return def; } },
  del(key) { try { localStorage.removeItem('hr_' + key); } catch(e) {} },

  // ---- User accounts ----
  saveUser(user) { 
    const users = this.load('users', {});
    users[user.phone] = user;
    this.save('users', users);
  },
  getUser(phone) { return (this.load('users', {}))[phone] || null; },
  setSession(user) { this.save('session', user); },
  getSession() { return this.load('session', null); },
  clearSession() { this.del('session'); },

  // ---- Ride request bus (simulates backend) ----
  // Keyed by rider phone so requests survive logout/login cycles.
  // phone param is optional — falls back to the active session's phone.
  postRideRequest(req) {
    this.save('active_request', req);                      // global slot for driver polling
    this.save('rideReq_' + req.riderId, req);              // per-rider persistent copy
  },
  getRideRequest(phone) {
    if (phone) return this.load('rideReq_' + phone, null); // rider re-login lookup
    return this.load('active_request', null);              // driver polling (no phone)
  },
  clearRideRequest(phone) {
    this.del('active_request');
    if (phone) this.del('rideReq_' + phone);
  },
  setRideStatus(status, phone) {
    const req = this.load('active_request', null);
    if (req) {
      req.status = status;
      this.save('active_request', req);
      const p = phone || req.riderId;
      if (p) this.save('rideReq_' + p, req);
    }
  },
  assignDriver(driver) {
    const req = this.load('active_request', null);
    if (req) {
      req.assignedDriver = driver;
      req.status = 'driver_assigned';
      this.save('active_request', req);
      if (req.riderId) this.save('rideReq_' + req.riderId, req); // keep per-rider copy in sync
    }
  },
  triggerSOS(role) {
    const req = this.load('active_request', null);
    if (req) {
      req.sos_active = true;
      req.sos_by = role;
      this.save('active_request', req);
      if (req.riderId) this.save('rideReq_' + req.riderId, req);
    }
  },

  // ---- Distance & pricing ----
  haversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  },
  calcFare(distKm, rideType) {
    const base = { mini: 30, prime: 50, share: 20 };
    const perKm = { mini: 12, prime: 18, share: 8 };
    const surge = 1.0;
    const raw = (base[rideType] + perKm[rideType] * distKm) * surge;
    return Math.round(raw / 5) * 5;
  },
  calcETA(distKm) { return Math.max(2, Math.round(distKm * 2.5 + 1)); },

  // ---- Claude API ----
  async claude(prompt) {
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'claude-3-sonnet-20240229', max_tokens: 150, messages: [{ role: 'user', content: prompt }] })
      });
      if (!r.ok) throw new Error('Claude API error');
      const d = await r.json();
      return d.content.map(b => b.text || '').join('');
    } catch (e) {
      console.warn('[HR Claude] API failed or no key, using fallback.');
      if (prompt.includes('welcome')) return "Welcome back! We're glad to see you again. GPS is active and your safety is our priority.";
      if (prompt.includes('tip')) return "Always share your live trip with a trusted contact. We're tracking your route 24/7.";
      return "I'm here to ensure your journey is safe and comfortable. How can I help you today?";
    }
  },

  // ---- Toast ----
  toast(msg, type = 'default') {
    let t = document.getElementById('hr-toast');
    if (!t) { t = document.createElement('div'); t.id = 'hr-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.style.cssText = `position:fixed;bottom:28px;left:50%;transform:translateX(-50%);padding:11px 22px;border-radius:40px;font-size:13px;font-family:'Outfit',sans-serif;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,.2);transition:opacity .3s;color:#fff;background:${type==='danger'?'#D32F2F':type==='success'?'#1A7A4A':'#1C0A12'}`;
    t.style.opacity = '1'; t.style.display = 'block';
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.style.display='none', 300); }, 3500);
  },

  // ---- Mumbai places ----
  PLACES: [
    {n:'Bandra West',l:[19.0596,72.8295]},{n:'BKC, Bandra East',l:[19.0630,72.8650]},
    {n:'Andheri Station',l:[19.1197,72.8468]},{n:'Juhu Beach',l:[19.1075,72.8263]},
    {n:'Churchgate Station',l:[18.9322,72.8264]},{n:'Dadar Station',l:[19.0178,72.8478]},
    {n:'Powai Lake',l:[19.1176,72.9060]},{n:'Worli Sea Face',l:[19.0176,72.8152]},
    {n:'Colaba Causeway',l:[18.9067,72.8147]},{n:'Chembur',l:[19.0626,72.9010]},
    {n:'Malad West',l:[19.1870,72.8478]},{n:'Thane Station',l:[19.2183,72.9781]},
    {n:'Vashi, Navi Mumbai',l:[19.0771,73.0100]},{n:'CST Station',l:[18.9398,72.8354]},
    {n:'Airport T2, Sahar',l:[19.0895,72.8656]},{n:'Versova',l:[19.1318,72.8110]},
    {n:'Goregaon West',l:[19.1550,72.8496]},{n:'Borivali Station',l:[19.2310,72.8568]},
    {n:'Kurla Station',l:[19.0717,72.8794]},{n:'Lower Parel',l:[18.9940,72.8296]},
    {n:'Santacruz',l:[19.0850,72.8490]},{n:'Kandivali',l:[19.2045,72.8490]}
  ],

  searchPlaces(q) {
    q = q.toLowerCase();
    return this.PLACES.filter(p => p.n.toLowerCase().includes(q));
  }
};

// Poll for ride updates (simulates real-time)
HR.startPolling = function(cb, interval = 2000) {
  if (HR._pollTimer) clearInterval(HR._pollTimer);
  HR._pollTimer = setInterval(cb, interval);
};
HR.stopPolling = function() {
  if (HR._pollTimer) { clearInterval(HR._pollTimer); HR._pollTimer = null; }
};