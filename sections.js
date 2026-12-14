const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const episodeTemplate = document.querySelector('[data-episode-player]');
const episodePicker = document.querySelector('.episode-list');
const playlistIframe = episodeTemplate.content.firstElementChild;
const playlistEmbed = new URL(playlistIframe.dataset.src);
const playlistId = playlistEmbed.searchParams.get('list');
const episodes = episodePicker.closest('.episodes');
const episodeNavigation = episodes.querySelector('.episode-navigation');
const episodePosition = episodeNavigation.querySelector('[data-episode-position]');
const [previousEpisodes, nextEpisodes] = episodeNavigation.querySelectorAll('button');
let episodeUrl = playlistEmbed;
let episodeTitle = playlistIframe.title;
let episodeLink = `https://www.youtube.com/playlist?list=${playlistId}`;
let episodePlayer;

// YouTube's embedded player sends its ready, state, and progress messages to
// the parent. The separate iframe_api script is unnecessary for this bridge.
function connectRoomPlayer(frame, {ready, progress, state, unavailable} = {}) {
  const fallback = frame.parentElement.querySelector('.room-embed-fallback');
  const origin = new URL(frame.dataset.src).origin;
  const id = frame.title.includes('playlist') ? 'room-episodes' : 'room-music';
  let waiting;
  let expiry;
  let playbackExpiry;
  let connected = false;

  function send(event, data) {
    frame.contentWindow?.postMessage(JSON.stringify({event, id, channel: 'widget', ...data}), origin);
  }

  function command(func, ...args) {
    if (func === 'pauseVideo' || func === 'cueVideoById') window.clearTimeout(playbackExpiry);
    if (!connected) return;
    if (func === 'playVideo' || func === 'loadVideoById') expectPlayback();
    send('command', {func, args});
  }

  function showFallback(message) {
    window.clearTimeout(playbackExpiry);
    fallback.hidden = false;
    unavailable?.(message);
  }

  // A frame can be ready while the video stream itself is blocked or stalls.
  function expectPlayback() {
    window.clearTimeout(playbackExpiry);
    playbackExpiry = window.setTimeout(() => {
      showFallback('The video did not start. Tap Play in the video, or open it on YouTube.');
    }, 9000);
  }

  function notePlayback(state) {
    if (state !== 1) return;
    window.clearTimeout(playbackExpiry);
    fallback.hidden = true;
  }

  window.addEventListener('message', event => {
    if (event.origin !== origin || event.source !== frame.contentWindow || typeof event.data !== 'string') return;
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (!message || (message.id && message.id !== id)) return;

    if (message.event === 'onReady' && !connected) {
      connected = true;
      window.clearInterval(waiting);
      window.clearTimeout(expiry);
      for (const eventName of ['onStateChange', 'onError', 'onAutoplayBlocked']) command('addEventListener', eventName);
      fallback.hidden = true;
      ready?.();
    } else if (message.event === 'onError') {
      showFallback('This video could not play here. Open it on YouTube.');
    } else if (message.event === 'onAutoplayBlocked') {
      showFallback('Tap Play in the video, or open it on YouTube.');
    } else if (message.event === 'onStateChange') {
      notePlayback(message.info);
      state?.(message.info);
    } else if (message.event === 'initialDelivery' || message.event === 'infoDelivery') {
      notePlayback(message.info?.playerState);
      progress?.(message.info);
    }
  });

  function navigate(source, watchUrl, play = false) {
    const url = new URL(source);
    url.searchParams.set('enablejsapi', '1');
    url.searchParams.set('playsinline', '1');
    url.searchParams.set('autoplay', play ? '1' : '0');
    if (location.origin !== 'null') url.searchParams.set('origin', location.origin);
    connected = false;
    fallback.href = watchUrl;
    fallback.hidden = true;
    window.clearInterval(waiting);
    window.clearTimeout(expiry);
    window.clearTimeout(playbackExpiry);
    frame.src = url.href;
    waiting = window.setInterval(() => send('listening'), 250);
    expiry = window.setTimeout(() => {
      window.clearInterval(waiting);
      showFallback('The embedded player did not load. Open it on YouTube.');
    }, 8000);
    if (play) expectPlayback();
  }

  return {navigate, command, get ready() { return connected; }};
}

function syncEpisodePosition() {
  const max = episodePicker.scrollWidth - episodePicker.clientWidth;
  const left = episodePicker.scrollLeft;
  episodeNavigation.hidden = !responsiveRoom.matches || max <= 1;
  episodePosition.value = max > 0 ? Math.max(0, Math.min(100, left / max * 100)) : 0;
  previousEpisodes.disabled = left <= 1;
  nextEpisodes.disabled = max - left <= 1;
}

episodeNavigation.addEventListener('click', event => {
  const button = event.target.closest('[data-episode-step]');
  if (!button) return;
  const [first, second] = episodePicker.children;
  episodePicker.scrollBy({
    left: (second.offsetLeft - first.offsetLeft) * Number(button.dataset.episodeStep),
    behavior: motionPreference.matches ? 'auto' : 'smooth',
  });
});

episodePosition.addEventListener('input', () => {
  episodePicker.scrollLeft = (episodePicker.scrollWidth - episodePicker.clientWidth) * episodePosition.valueAsNumber / 100;
});

episodePicker.addEventListener('scroll', syncEpisodePosition, {passive: true});
window.addEventListener('resize', syncEpisodePosition);
window.addEventListener('load', syncEpisodePosition, {once: true});
syncEpisodePosition();

function prepareRoomEmbed(template, load) {
  const button = template.parentElement.querySelector('.room-embed-start');
  let frame;

  function start(play = false) {
    if (frame) return frame;
    frame = template.content.firstElementChild.cloneNode(true);
    template.replaceWith(frame);
    button.hidden = true;
    load(frame, play);
    return frame;
  }

  function watch() {
    if (frame) return;
    if (!('IntersectionObserver' in window)) {
      start();
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      start();
    });
    observer.observe(template.parentElement);
  }

  if (compactRoom) {
    button.hidden = false;
    button.addEventListener('click', () => start(true).focus({preventScroll: true}), {once: true});
  } else if (document.documentElement.classList.contains('awaiting-room')) {
    document.addEventListener('room-ready', watch, {once: true});
  } else {
    watch();
  }
  return start;
}

const startEpisode = prepareRoomEmbed(episodeTemplate, (frame, play) => {
  episodePlayer = connectRoomPlayer(frame);
  frame.title = episodeTitle;
  episodePlayer.navigate(episodeUrl, episodeLink, play);
});

episodes.addEventListener('room-scene-visibility', () => {
  if (!episodes.hasAttribute('data-scene-visible')) episodePlayer?.command('pauseVideo');
});

episodePicker.addEventListener('click', event => {
  const card = event.target.closest('.episode-card');
  if (!card || event.defaultPrevented || event.button !== 0 || event.metaKey ||
      event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  const current = episodePicker.querySelector('[aria-current="true"]');
  if (card !== current) {
    episodeLink = card.href;
    const videoId = new URL(episodeLink).searchParams.get('v');
    episodeUrl = videoId ? new URL(`/embed/${videoId}`, playlistEmbed.origin) : playlistEmbed;
    episodeUrl.searchParams.set('list', playlistId);
    episodeTitle = videoId ? 'Chan’s Room · ' + card.querySelector('.episode-label').textContent : playlistIframe.title;
    current?.removeAttribute('aria-current');
    card.setAttribute('aria-current', 'true');
  }

  const wasMounted = Boolean(episodePlayer);
  const frame = startEpisode(true);
  frame.title = episodeTitle;
  if (wasMounted && (card !== current || !episodePlayer.ready)) {
    episodePlayer.navigate(episodeUrl, episodeLink, true);
  } else if (wasMounted) {
    episodePlayer.command('playVideo');
  }
  frame.scrollIntoView({block: 'nearest', behavior: motionPreference.matches ? 'auto' : 'smooth'});
});

function prepareTypedDialogue(dialogue) {
  const copy = dialogue.querySelector('.quote-copy');
  const typed = document.createElement('span');
  typed.className = 'quote-typing';
  typed.setAttribute('aria-hidden', 'true');

  let index = 0;
  for (const line of copy.querySelectorAll('.quote-line')) {
    const typedLine = document.createElement('span');
    typedLine.className = 'quote-line';
    for (const word of line.textContent.trim().split(/(\s+)/)) {
      if (/^\s+$/.test(word)) {
        typedLine.append(word);
        index++;
        continue;
      }

      const chunk = document.createElement('span');
      chunk.className = 'quote-word';
      for (const letter of word) {
        const span = document.createElement('span');
        span.className = 'quote-letter';
        span.style.setProperty('--letter', String(index++));
        span.textContent = letter;
        chunk.append(span);
      }
      typedLine.append(chunk);
    }
    typed.append(typedLine);
  }

  copy.classList.add('quote-reserve');
  dialogue.append(typed);
  dialogue.addEventListener('animationend', (event) => {
    if (event.target !== typed.querySelector('.quote-line:last-child .quote-word:last-child .quote-letter:last-child')) return;
    typed.remove();
    copy.classList.remove('quote-reserve');
  });
}

if ('IntersectionObserver' in window && !motionPreference.matches) {
  const dialogueObserver = new IntersectionObserver((entries) => {
    for (const {isIntersecting, target} of entries) {
      if (!isIntersecting) continue;
      target.classList.remove('dialogue-pending');
      dialogueObserver.unobserve(target);
    }
  }, {threshold: .28});

  for (const dialogue of document.querySelectorAll('[data-dialogue]')) {
    dialogue.classList.add('dialogue-pending');
    if (dialogue.dataset.dialogue === 'type') prepareTypedDialogue(dialogue);
    dialogueObserver.observe(dialogue);
  }
}
