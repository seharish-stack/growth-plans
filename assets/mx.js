/* Mavryk growth pack analytics (PostHog, US cloud).
   - Skips Sehar's own visits: open any pack once with ?me=1 on each browser/device (?me=0 undoes it).
   - Before consent: no cookies or local storage, no recordings. Page views, clicks, scroll and section time only.
   - After "Allow": session recordings and a remembered visitor.
   - Each visit is tagged with the lead (folder name) and the pack variant (the $k folder). */
(function () {
  try {
    var q = location.search;
    if (/[?&]me=1/.test(q)) { try { localStorage.setItem('mx_me', '1'); } catch (e) {} }
    if (/[?&]me=0/.test(q)) { try { localStorage.removeItem('mx_me'); } catch (e) {} }
    var me = false; try { me = localStorage.getItem('mx_me') === '1'; } catch (e) {}
    if (me) return;

    var parts = location.pathname.split('/').filter(Boolean);
    if (parts[0] === 'growth-plans') parts.shift();
    var lead = parts[0] || 'home', variant = parts[1] || '';
    if (lead === 'home' || lead === 'assets') return;

    var consent = null; try { consent = localStorage.getItem('mx_consent'); } catch (e) {}

    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled getFeatureFlag onFeatureFlags identify setPersonProperties group alias set_config startSessionRecording stopSessionRecording".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

    var granted = consent === 'yes';
    posthog.init('phc_Bqv38kF2vwBgDWVmgJbVoCMeMVuRzkUqZZ5a9s78PBNY', {
      api_host: 'https://us.i.posthog.com',
      person_profiles: 'identified_only',
      persistence: granted ? 'localStorage+cookie' : 'memory',
      disable_session_recording: !granted,
      capture_pageview: true,
      capture_pageleave: true,
      enable_heatmaps: true,
      autocapture: true
    });
    posthog.register({ lead: lead, pack_variant: variant, consent: granted ? 'yes' : (consent === 'no' ? 'no' : 'none') });
    posthog.identify(lead, { lead: lead });

    // ---- time per section and scroll depth ----
    var secs = Array.prototype.slice.call(document.querySelectorAll('section[id], section.hero, section.close'));
    var name = function (s) { return s.id || (s.className || 'section').split(' ')[0]; };
    var shown = {}, since = {}, total = {}, maxDepth = 0, sent = false;
    if ('IntersectionObserver' in window && secs.length) {
      var io = new IntersectionObserver(function (es) {
        var now = Date.now();
        es.forEach(function (en) {
          var k = name(en.target);
          if (en.isIntersecting) {
            since[k] = now;
            if (!shown[k]) { shown[k] = 1; posthog.capture('section_viewed', { section: k }); }
          } else if (since[k]) { total[k] = (total[k] || 0) + (now - since[k]); since[k] = 0; }
        });
      }, { threshold: 0.35 });
      secs.forEach(function (s) { io.observe(s); });
    }
    window.addEventListener('scroll', function () {
      var h = document.documentElement.scrollHeight - innerHeight;
      if (h > 0) maxDepth = Math.max(maxDepth, Math.round(scrollY / h * 100));
    }, { passive: true });
    var flush = function () {
      if (sent) return; sent = true;
      var now = Date.now(), out = {}, sum = 0;
      Object.keys(since).forEach(function (k) { if (since[k]) total[k] = (total[k] || 0) + (now - since[k]); });
      Object.keys(total).forEach(function (k) { out['s_' + k] = Math.round(total[k] / 1000); sum += total[k]; });
      out.seconds_on_page = Math.round(sum / 1000); out.scroll_depth = maxDepth;
      out.sections = Object.keys(total).map(function (k) { return k + ':' + Math.round(total[k] / 1000); }).join(',');
      posthog.capture('pack_read', out, { transport: 'sendBeacon' });
    };
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    window.addEventListener('pagehide', flush);

    // ---- booking clicks ----
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a[href]');
      if (!a) return;
      var h = a.getAttribute('href') || '';
      if (/leadconnectorhq|calendly|booking/i.test(h)) posthog.capture('booking_click', { href: h });
      else if (/loom\.com/i.test(h)) posthog.capture('loom_click', { href: h });
    }, true);

    // ---- consent banner ----
    if (consent) return;
    var b = document.createElement('div');
    b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Analytics choice');
    b.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;max-width:460px;margin:0 auto;z-index:2147483000;background:#fff;color:#222;border:1px solid rgba(0,0,0,.12);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.15);padding:14px 16px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;gap:12px;align-items:center;flex-wrap:wrap';
    var t = document.createElement('div'); t.style.cssText = 'flex:1 1 220px';
    t.textContent = 'Can we use cookies and record how this page is used, so we can improve it? Nothing is shared or sold.';
    var mk = function (label, primary) { var x = document.createElement('button'); x.type = 'button'; x.textContent = label; x.style.cssText = 'border-radius:999px;padding:8px 16px;font:inherit;font-weight:600;cursor:pointer;border:1px solid ' + (primary ? '#222;background:#222;color:#fff' : 'rgba(0,0,0,.2);background:#fff;color:#222'); return x; };
    var yes = mk('Allow', true), no = mk('No thanks', false);
    yes.onclick = function () {
      try { localStorage.setItem('mx_consent', 'yes'); } catch (e) {}
      posthog.set_config({ persistence: 'localStorage+cookie', disable_session_recording: false });
      posthog.register({ consent: 'yes' }); posthog.startSessionRecording(); b.remove();
    };
    no.onclick = function () { try { localStorage.setItem('mx_consent', 'no'); } catch (e) {} posthog.register({ consent: 'no' }); b.remove(); };
    b.append(t, no, yes);
    var add = function () { document.body.appendChild(b); };
    if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  } catch (e) {}
})();
