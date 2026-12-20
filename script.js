const CONFIG = {
  email: 'personal@jakoyka.com',
  formEndpoint: 'https://api.qlist.io/api/formsubmit',
  formId: '76bd96e9-c848-4eb2-8739-1f54306b829e'
};

document.addEventListener('dragstart', e => { if (e.target.tagName === 'IMG') e.preventDefault(); });

const $ = s => document.querySelector(s);

/* "You Sure?" popup for external links and the email button */
const dlg = $('#confirm');
if (dlg) {
  const yes = $('#c-yes'), no = $('#c-no');
  let action = null, doneLabel = '';

  const ask = (text, fn, done = '') => {
    $('#c-text').textContent = text;
    action = fn; doneLabel = done; yes.textContent = 'Hell Yeah';
    dlg.showModal();
  };

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-go],[data-copy]');
    if (!a) return;
    e.preventDefault();
    if (a.dataset.go) {
      ask('You will be redirected to:\n' + a.dataset.go.replace(/^https?:\/\//, ''),
          () => window.open(a.dataset.go, '_blank', 'noopener'));
    } else {
      ask('Email will be copied to clipboard:\n' + CONFIG.email,
          () => navigator.clipboard.writeText(CONFIG.email).then(() => true, () => false), 'Copied!');
    }
  });

  yes.onclick = async () => {
    const ok = await action();
    if (doneLabel) { yes.textContent = ok === false ? 'Copy failed' : doneLabel; setTimeout(() => dlg.close(), 800); }
    else dlg.close();
  };
  no.onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
}

/* Contact form */
const form = $('#form');
if (form) {
  const sel = $('.sel'), btn = $('.sel-btn'), val = $('#reason'), lbl = $('#reason-label');
  const opts = [...sel.querySelectorAll('[role=option]')];
  const first = opts[0].textContent;
  const toggle = open => { sel.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); if (open) opts.find(o => o.getAttribute('aria-selected') === 'true').focus(); };

  let suppressBtnClick = false;
  btn.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !sel.classList.contains('open')) return;
    e.preventDefault(); toggle(false); btn.focus(); suppressBtnClick = true;
  });
  btn.addEventListener('pointerup', () => { if (suppressBtnClick) setTimeout(() => { suppressBtnClick = false; }, 350); });
  btn.addEventListener('pointercancel', () => { suppressBtnClick = false; });
  btn.onclick = () => {
    if (suppressBtnClick) { suppressBtnClick = false; return; }
    const open = !sel.classList.contains('open'); toggle(open); if (!open) btn.focus();
  };
  btn.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); toggle(true); } };
  opts.forEach(o => {
    const pick = () => {
      val.value = lbl.textContent = o.textContent;
      opts.forEach(x => x.setAttribute('aria-selected', x === o));
      toggle(false); btn.focus();
    };
    o.onclick = pick;
    o.addEventListener('pointerup', e => { if (e.pointerType === 'touch') { e.preventDefault(); pick(); } });
    o.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); (opts[opts.indexOf(o) + 1] || o).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (opts[opts.indexOf(o) - 1] || o).focus(); }
    };
  });
  document.addEventListener('click', e => { if (!sel.contains(e.target)) toggle(false); });
  sel.addEventListener('keydown', e => { if (e.key === 'Escape') { toggle(false); btn.focus(); } });
  sel.addEventListener('focusout', e => { if (!sel.contains(e.relatedTarget)) toggle(false); });

  form.onsubmit = async e => {
    e.preventDefault();
    const st = $('#status');
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const fd = new FormData(form);
    const d = Object.fromEntries(fd);

    if (CONFIG.formEndpoint && CONFIG.formId) {
      const send = form.querySelector('button[type=submit]');
      send.disabled = true;
      st.textContent = 'Sending…';
      // Real HTML form post into a hidden iframe: exactly what QList's snippet does (no CORS issues),
      // but the visitor stays on the page.
      const fields = {
        jg_id: CONFIG.formId,
        _subject: d.reason + ' · jakoyka.com',
        _replyto: d.email,
        email: d.email, reason: d.reason, text: d.text
      };
      if (fd.has('jg_botcheck')) fields.jg_botcheck = 'on';   // honeypot ticked = bot

      const frame = document.createElement('iframe');
      frame.name = 'qlist-target'; frame.hidden = true;
      const f = document.createElement('form');
      f.method = 'POST'; f.action = CONFIG.formEndpoint; f.target = frame.name; f.hidden = true;
      for (const [k, v] of Object.entries(fields)) {
        const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.append(i);
      }
      document.body.append(frame, f);

      const ok = await new Promise(res => {
        const t = setTimeout(() => res(false), 15000);
        frame.addEventListener('load', () => { clearTimeout(t); res(true); }, { once: true });
        f.submit();
      });
      frame.remove(); f.remove();

      if (ok) {
        form.reset(); val.value = lbl.textContent = first;
        opts.forEach((x, i) => x.setAttribute('aria-selected', i === 0));
        st.textContent = 'Sent. Thanks!';
      } else st.textContent = 'Something broke. Try again?';
      send.disabled = false;
    } else {
      location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(d.reason)}` +
        `&body=${encodeURIComponent(d.text + '\n\nFrom: ' + d.email)}`;
    }
  };
}


/* =====================================================================
   Motion & extras
   ===================================================================== */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---- Tagline: every few seconds it glitches and "decodes" into another phrase ---- */
{
  const tag = $('#tagline');
  if (tag && !reduceMotion) {
    // The text already in the HTML is always phrase #0. Add / edit the rest here (keep them under ~40 characters).
    const PHRASES = [
      tag.textContent.trim(),
      'It’s not my fault.',
      'Still here? Weird.',
      'Go touch some grass.',
      'Don’t read the commit history.',
      'Built at 3am, regretted already.',
      'Present day, Present time.',
      'Maybe in another life.',
      'Totally better than you.',
      'This site has no personality.'
    ];
    const GLYPHS = '█▓▒░/<>';
    const rnd = () => GLYPHS[Math.random() * GLYPHS.length | 0];
    let cur = 0;

    async function morph(to) {
      const from = tag.textContent, STEPS = 20, SCRAMBLE = 5;
      const at = [...to].map(() => SCRAMBLE + Math.random() * STEPS * .9);
      for (let s = 0; s < STEPS + SCRAMBLE; s++) {
        tag.textContent = s < SCRAMBLE
          ? [...from].map(c => (c === ' ' || Math.random() < .4) ? c : rnd()).join('')
          : [...to].map((c, i) => (c === ' ' || s >= at[i]) ? c : rnd()).join('');
        await wait(60);
      }
      tag.textContent = to;
    }

    (async () => {
      await wait(5000);
      for (;;) {
        while (document.hidden) await wait(1000);
        let next;
        do { next = Math.random() * PHRASES.length | 0; } while (next === cur);
        cur = next;
        await morph(PHRASES[cur]);
        await wait(3500 + Math.random() * 2500);
      }
    })();
  }
}

/* ---- Character: blinks, looks at the cursor (all 4 directions), reacts to projects ----
   Works with just assets/photo.webp. Extra files are picked up automatically if they exist
   (same canvas size as photo.webp, transparent WEBP):
     photo-blink.webp     full frame, eyes closed
     photo-wow.webp       full frame, surprised face (shown while hovering a project)
     photo-nopupils.webp  full frame WITHOUT pupils   } both needed for eye tracking
     photo-pupils.webp    only the pupils, rest transparent }                                  */
{
  const root = $('#char');
  if (root && !reduceMotion) {
    const rig = root.querySelector('.rig'), base = root.querySelector('.c-base');
    const SIZE = 1024;                         // sprite size in px
    const EYES = { x: .5, y: .3335 };           // where the eyes sit inside the sprite (0..1)
    const VOXEL = 38 / SIZE;                   // one voxel as a fraction of the sprite width; pupils jump in whole voxels
    // The "sockets": the white area of each eye, in sprite pixels. Pupils are clipped to these, never drawn outside.
    const SOCKETS = [{ x0: 398, x1: 475 }, { x0: 549, x1: 626 }];   // left eye, right eye
    const EYE_Y0 = 303, EYE_Y1 = 380;
    const pct = v => (v / SIZE * 100).toFixed(3) + '%';
    const boxClip = (x0, x1) => `inset(${pct(EYE_Y0)} ${pct(SIZE - x1)} ${pct(SIZE - EYE_Y1)} ${pct(x0)})`;

    const has = src => new Promise(res => { const i = new Image(); i.onload = () => res(true); i.onerror = () => res(false); i.src = src; });
    const layer = (src, cls, parent = rig) => { const i = new Image(); i.src = src; i.alt = ''; i.draggable = false; i.className = 'c-layer ' + cls; parent.append(i); return i; };

    (async () => {
      const dir = base.getAttribute('src').replace(/photo\.webp$/, '');
      const [okBlink, okWow, okBase, okPupils] = await Promise.all(
        ['photo-blink', 'photo-wow', 'photo-nopupils', 'photo-pupils'].map(n => has(dir + n + '.webp')));

      let eyes = null, blink = null, wow = null;

      // One pupils image per eye, each inside its own clipped box = the eye socket.
      if (okBase && okPupils) {
        base.src = dir + 'photo-nopupils.webp';
        eyes = SOCKETS.map(s => {
          const box = document.createElement('div');
          box.className = 'c-eye';
          box.style.clipPath = boxClip(s.x0, s.x1);
          rig.append(box);
          return layer(dir + 'photo-pupils.webp', 'c-pupils', box);
        });
      }
      // The blink frame is clipped to the eye area, so a blink can only ever change the eyes, never shift the body.
      if (okBlink) {
        blink = layer(dir + 'photo-blink.webp', 'c-blink');
        blink.style.clipPath = boxClip(SOCKETS[0].x0, SOCKETS[1].x1);
      }
      if (okWow) {
        wow = layer(dir + 'photo-wow.webp', 'c-wow');
        wow.style.clipPath = `inset(${pct(302)} ${pct(SIZE - 665)} ${pct(SIZE - 605)} ${pct(359)})`;
      };

      /* look at the cursor */
      if (eyes && matchMedia('(pointer: fine)').matches) {
        let mx = 0, my = 0, queued = false;
        const update = () => {
          queued = false;
          const r = root.getBoundingClientRect();
          const dx = mx - (r.left + r.width * EYES.x), dy = my - (r.top + r.height * EYES.y);
          const d = Math.hypot(dx, dy) || 1, k = Math.min(d / 350, 1);
          const vox = Math.round(r.width * VOXEL);
          const sx = Math.round(dx / d * k * 1.4);   // -1, 0 or +1 voxel
          const sy = Math.round(dy / d * k * 1.4);   // -1 (up), 0 or +1 (down)
          // A pupil is 1 voxel wide in a 2-voxel socket. At rest each one sits in the column next to the nose,
          // so the left eye may only step left and the right eye only right (never out of the socket).
          const ox = [Math.min(0, sx), Math.max(0, sx)];
          // Vertically the pupil moves a full voxel; the socket clip cuts it in half, which reads as looking up / down.
          eyes.forEach((p, i) => { p.style.transform = `translate(${ox[i] * vox}px, ${sy * vox}px)`; });
        };
        addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
      }

      /* react to project links and socials (hover or keyboard focus) */
      let surprised = false, hovering = false, focused = false;
      const react = on => { surprised = on; wow.classList.toggle('on', on); };
      const sync = () => react(hovering || focused);
      if (wow) {
        document.querySelectorAll('.project h3 a, .socials a').forEach(a => {
          a.addEventListener('mouseenter', () => { hovering = true; sync(); });
          a.addEventListener('mouseleave', () => { hovering = false; sync(); });
          // Only keyboard focus counts. A mouse click also focuses the link, and closing the
          // "You Sure?" popup hands focus back to it, which used to leave him stuck surprised.
          a.addEventListener('focus', () => { focused = a.matches(':focus-visible'); sync(); });
          a.addEventListener('blur', () => { focused = false; sync(); });
        });
        // The popup (a modal dialog) blocks mouseleave from ever reaching the link, so reset when any dialog closes.
        // 'close' doesn't bubble, hence capture.
        document.addEventListener('close', () => { hovering = false; focused = false; sync(); }, true);
        // Same idea if the tab/window loses the pointer for any other reason.
        addEventListener('blur', () => { hovering = false; sync(); });
      }

      /* blink at random intervals, sometimes twice */
      if (blink) {
        const once = async () => { blink.classList.add('on'); await wait(130); blink.classList.remove('on'); };
        for (;;) {
          await wait(2200 + Math.random() * 4200);
          if (surprised || document.hidden) continue;
          await once();
          if (Math.random() < .2) { await wait(170); if (!surprised) await once(); }
        }
      }
    })();
  }
}

/* ---- Project photos: hover lives in CSS; this is the grow-from-thumbnail lightbox ---- */
{
  const lb = $('#lightbox'), img = $('#lb-img'), count = $('#lb-count');
  if (lb) {
    const OPEN = { transform: 'none', clipPath: 'inset(0px round 12px)' };
    let group = [], idx = 0, busy = false;

    const inView = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };

    // Pose that makes the big image look exactly like a given thumbnail (same position, size and crop).
    const pose = thumbImg => {
      const f = thumbImg.getBoundingClientRect(), t = img.getBoundingClientRect();
      const s = Math.max(f.width / t.width, f.height / t.height);
      const dx = (f.left + f.width / 2) - (t.left + t.width / 2);
      const dy = (f.top + f.height / 2) - (t.top + t.height / 2);
      const ix = Math.max(0, (t.width - f.width / s) / 2), iy = Math.max(0, (t.height - f.height / s) / 2);
      return { transform: `translate(${dx}px,${dy}px) scale(${s})`, clipPath: `inset(${iy}px ${ix}px round ${16 / s}px)` };
    };

    const show = i => {
      idx = (i + group.length) % group.length;
      const t = group[idx], ti = t.querySelector('img');
      img.src = ti.currentSrc || ti.src;
      img.alt = ti.alt;
      count.textContent = `${idx + 1} / ${group.length}`;
      group.forEach((g, k) => g.classList.toggle('is-open', k === idx));
      t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    };

    async function openPhoto(thumb) {
      if (busy) return;
      busy = true;
      group = [...thumb.closest('.gallery').querySelectorAll('.thumb')];
      lb.toggleAttribute('data-single', group.length < 2);
      img.style.opacity = 0;
      show(group.indexOf(thumb));
      lb.showModal();
      await img.decode().catch(() => {});
      const from = pose(group[idx].querySelector('img'));
      img.style.opacity = '';
      if (!reduceMotion) img.animate([from, OPEN], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' });
      busy = false;
    }

    async function closePhoto() {
      if (busy || !lb.open) return;
      busy = true;
      lb.classList.add('closing');
      const ti = group[idx].querySelector('img');
      if (!reduceMotion && inView(ti)) {
        await img.animate([OPEN, pose(ti)], { duration: 380, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished.catch(() => {});
      } else if (!reduceMotion) {
        await wait(250);
      }
      lb.close();
      img.getAnimations().forEach(a => a.cancel());
      lb.classList.remove('closing');
      group.forEach(g => g.classList.remove('is-open'));
      busy = false;
    }

    async function step(d) {
      if (busy || group.length < 2) return;
      busy = true;
      if (!reduceMotion) await img.animate({ opacity: [1, 0] }, { duration: 120, fill: 'forwards' }).finished.catch(() => {});
      show(idx + d);
      await img.decode().catch(() => {});
      img.getAnimations().forEach(a => a.cancel());
      if (!reduceMotion) img.animate({ opacity: [0, 1], transform: [`translateX(${d * 24}px)`, 'none'] }, { duration: 220, easing: 'ease-out' });
      busy = false;
    }

    document.addEventListener('click', e => { const t = e.target.closest('.thumb'); if (t) openPhoto(t); });
    lb.addEventListener('click', e => {
      if (e.target.closest('.lb-prev')) step(-1);
      else if (e.target.closest('.lb-next')) step(1);
      else closePhoto();
    });
    lb.addEventListener('cancel', e => { e.preventDefault(); closePhoto(); });   // Esc
    lb.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
  }
}