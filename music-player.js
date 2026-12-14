(() => {
  const music = document.querySelector('.music');
  const panel = music.querySelector('[data-music-controls]');
  const template = music.querySelector('[data-music-video]');
  const originalEmbed = new URL(template.content.firstElementChild.dataset.src);
  const title = panel.querySelector('[data-track-title]');
  const transport = panel.querySelector('[data-track-toggle]');
  const seek = panel.querySelector('[data-track-seek]');
  const status = panel.querySelector('[data-music-status]');
  const fallback = music.querySelector('.room-embed-fallback');
  const tracks = JSON.parse(music.querySelector('[data-tracks]').textContent);

  let index = 0;
  let frame;
  let player;
  let wantsPlayback = false;
  let lastState;

  function setTransport(active) {
    wantsPlayback = active;
    transport.dataset.transport = active ? 'stop' : 'play';
    transport.setAttribute('aria-label', active ? 'Stop' : 'Play');
  }

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function paintProgress() {
    seek.style.setProperty('--track-progress', `${seek.valueAsNumber / Number(seek.max || 1) * 100}%`);
  }

  function syncState(state) {
    if (!Number.isInteger(state) || lastState === state) return;
    lastState = state;
    if (state === 1) {
      setTransport(true);
      showStatus('');
    } else if (state === 0 || state === 2) {
      setTransport(false);
    }
    music.dataset.musicPlaying = String(state === 1);
  }

  function syncProgress(info) {
    if (!info) return;
    syncState(info.playerState);
    if (seek.matches(':active')) return;
    if (Number.isFinite(info.duration) && info.duration > 0) {
      seek.max = info.duration;
      seek.disabled = false;
    }
    if (Number.isFinite(info.currentTime)) seek.value = info.currentTime;
    paintProgress();
  }

  function selectTrack(play) {
    const track = tracks[index];
    title.textContent = track.title;
    title.href = 'https://music.youtube.com/watch?v=' + track.id;
    fallback.href = 'https://www.youtube.com/watch?v=' + track.id;
    seek.value = 0;
    seek.max = 1;
    seek.disabled = true;
    lastState = undefined;
    music.dataset.musicPlaying = 'false';
    paintProgress();
    showStatus('');
    if (!player) return;

    frame.title = track.title + ' by Stray Kids on YouTube';
    if (player.ready) {
      fallback.hidden = true;
      player.command(play ? 'loadVideoById' : 'cueVideoById', track.id, 0);
    } else {
      const url = new URL(originalEmbed);
      url.pathname = `/embed/${track.id}`;
      player.navigate(url, fallback.href, play);
    }
  }

  const startMusic = prepareRoomEmbed(template, (embed, play) => {
    frame = embed;
    player = connectRoomPlayer(frame, {
      ready: () => { if (wantsPlayback) player.command('playVideo'); },
      state: syncState,
      progress: syncProgress,
      unavailable(message) {
        setTransport(false);
        music.dataset.musicPlaying = 'false';
        showStatus(message);
      },
    });
    setTransport(play);
    selectTrack(play);
  });

  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-track-step]');
    if (!button) return;
    index = (index + Number(button.dataset.trackStep) + tracks.length) % tracks.length;
    selectTrack(wantsPlayback);
  });

  transport.addEventListener('click', () => {
    if (!player) {
      startMusic(true);
    } else if (wantsPlayback) {
      setTransport(false);
      selectTrack(false);
    } else {
      setTransport(true);
      if (player.ready) player.command('playVideo');
      else selectTrack(true);
    }
  });

  seek.addEventListener('input', paintProgress);
  seek.addEventListener('change', () => player?.command('seekTo', seek.valueAsNumber, true));

  music.addEventListener('room-scene-visibility', () => {
    if (!music.hasAttribute('data-scene-visible') && wantsPlayback) player?.command('pauseVideo');
  });
})();
