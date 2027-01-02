import PreJoin from "./PreJoin";
import RoomExtras from "./RoomExtras";
import { useEffect, useRef, useState } from "react";

function connectionMessage(error, url) {
  const message = String(error?.message || error || "Unknown connection error");
  let host = "the configured LiveKit address";
  try { host = new URL(url).host; } catch { /* retain generic label */ }
  if (/engine not connected|publishing rejected|timeout/i.test(message)) {
    return `RelaeWerks could not finish connecting to LiveKit at ${host}. Check that the LiveKit container is running and that LIVEKIT_URL is reachable from this browser. Your room was not fully connected.`;
  }
  if (/WebSocket|network|failed to fetch|connection/i.test(message)) {
    return `The browser could not reach LiveKit at ${host}. Check the LiveKit service and its published ports (7880, 7881 and 7882/UDP).`;
  }
  return `Could not connect to the meeting server: ${message}`;
}

function mediaMessage(error, device) {
  const message = String(error?.message || error || "Unknown device error");
  if (error?.name === "NotAllowedError" || /permission|denied/i.test(message)) {
    return `Allow ${device} access in your browser's site permissions, then try again.`;
  }
  if (error?.name === "NotFoundError" || /not found|no device/i.test(message)) {
    return `No available ${device} was found. Connect one and try again.`;
  }
  if (/engine not connected|publishing rejected|timeout/i.test(message)) {
    return `The room connection was not ready when RelaeWerks tried to publish your ${device}. Check LiveKit connectivity, then retry.`;
  }
  return `Could not enable ${device}: ${message}`;
}

// LiveKit connection and device publishing are tracked separately so a microphone
// publishing failure is not incorrectly reported as a room-connection failure.
let savedDevices = null; // kept so moving to a breakout room does not ask again

export default function LiveRoom({ join, onLeave, onBreakoutAssigned, onReturnToMain, isBreakout = false }) {
  const [devices, setDevices] = useState(savedDevices);
  const stage = useRef(null);
  const audioHost = useRef(null);
  const roomRef = useRef(null);
  const attachedTracks = useRef(new Map());
  const micMeterRef = useRef({ context: null, frame: null });
  const [sharing, setSharing] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [connection, setConnection] = useState("connecting");
  const [connectionError, setConnectionError] = useState("");
  const [mediaError, setMediaError] = useState("");
  const [mic, setMic] = useState(false);
  const [cam, setCam] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [camBusy, setCamBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [videoCount, setVideoCount] = useState(0);
  const [caption, setCaption] = useState("");
  const [returnCountdown, setReturnCountdown] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const connected = connection === "connected";
  const micActive = speaking || micLevel > 0.035;

  function stopMicMeter(updateState = true) {
    const meter = micMeterRef.current;
    if (meter.frame !== null) cancelAnimationFrame(meter.frame);
    if (meter.context && meter.context.state !== "closed") meter.context.close().catch(() => {});
    micMeterRef.current = { context: null, frame: null };
    if (updateState) setMicLevel(0);
  }

  async function startMicMeter(localTrack) {
    const mediaTrack = localTrack?.mediaStreamTrack;
    const AudioContextImpl = window.AudioContext || window.webkitAudioContext;
    if (!mediaTrack || !AudioContextImpl) return;
    stopMicMeter();
    try {
      const context = new AudioContextImpl();
      micMeterRef.current = { context, frame: null };
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      const stream = new MediaStream([mediaTrack]);
      context.createMediaStreamSource(stream).connect(analyser);
      await context.resume();
      if (context.state === "closed" || micMeterRef.current.context !== context) return;
      const samples = new Uint8Array(analyser.fftSize);
      let frameCount = 0;
      const sample = () => {
        if (micMeterRef.current.context !== context) return;
        analyser.getByteTimeDomainData(samples);
        let energy = 0;
        for (let index = 0; index < samples.length; index += 1) {
          const value = (samples[index] - 128) / 128;
          energy += value * value;
        }
        const rms = Math.sqrt(energy / samples.length);
        if (frameCount % 4 === 0) setMicLevel(Math.min(1, rms * 8));
        frameCount += 1;
        micMeterRef.current.frame = requestAnimationFrame(sample);
      };
      sample();
    } catch {
      // LiveKit audio publishing still works if browser audio metering is unavailable.
    }
  }

  useEffect(() => {
    if (!devices) return undefined;
    let cancelled = false;
    let room;
    attachedTracks.current.clear();
    setConnection("connecting");
    setConnectionError("");
    setMediaError("");
    setMic(false);
    setCam(false);
    setVideoCount(0);
    setSharing(false);
    setAudioBlocked(false);

    const removeTrack = (track) => {
      if (!track) return;
      try { track.detach().forEach((element) => element.remove()); } catch { /* already detached */ }
      attachedTracks.current.delete(track.sid || track);
      if (track.kind === "video") {
        setVideoCount([...attachedTracks.current.values()].filter((item) => item.kind === "video").length);
      }
    };

    const attachTrack = (track, isLocal = false, who = null) => {
      if (!track || !stage.current || !audioHost.current) return;
      const key = track.sid || track;
      if (attachedTracks.current.has(key)) return;
      const element = track.attach();
      if (track.kind === "video") {
        element.classList.add("live__video");
        element.autoplay = true;
        element.playsInline = true;
        element.muted = !!isLocal;
        const tile = document.createElement("div");
        tile.className = "live__tile";
        tile.dataset.who = isLocal ? "local" : who?.identity || "";
        tile.dataset.name = (isLocal ? "You" : who?.name || "Guest") + (track.source === "screen_share" ? " · screen" : "");
        tile.appendChild(element);
        stage.current.appendChild(tile);
        attachedTracks.current.set(key, track);
        setVideoCount((count) => count + 1);
      } else {
        element.autoplay = true;
        audioHost.current.appendChild(element);
        attachedTracks.current.set(key, track);
      }
    };

    async function connect() {
      try {
        const { Room, RoomEvent } = await import("livekit-client");
        if (cancelled) return;
        room = new Room({
          audioCaptureDefaults: devices.micId ? { deviceId: devices.micId } : {},
          videoCaptureDefaults: devices.camId ? { deviceId: devices.camId } : {},
          adaptiveStream: true,
          dynacast: true,
        });
        roomRef.current = room;

        const showVideo = (publication) => {
          if (publication.kind !== "video") return;
          publication.track?.attachedElements.forEach((element) => { element.style.display = publication.isMuted ? "none" : ""; });
        };
        const onMuteChange = (publication, participant) => {
          showVideo(publication);
          // Keeps the button honest when the host mutes this person.
          if (participant === room.localParticipant && publication.source === "microphone") setMic(!publication.isMuted);
        };
        room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => { attachTrack(track, false, participant); showVideo(publication); });
        room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
          const talking = new Set(speakers.map((p) => (p === room.localParticipant ? "local" : p.identity)));
          stage.current?.querySelectorAll(".live__tile").forEach((tile) => tile.classList.toggle("is-speaking", talking.has(tile.dataset.who)));
        });
        room.on(RoomEvent.TrackMuted, onMuteChange);
        room.on(RoomEvent.TrackUnmuted, onMuteChange);
        room.on(RoomEvent.AudioPlaybackStatusChanged, () => setAudioBlocked(!room.canPlaybackAudio));
        room.on(RoomEvent.TrackUnsubscribed, removeTrack);
        room.on(RoomEvent.LocalTrackPublished, (publication) => {
          if (publication.kind === "video" && publication.track) attachTrack(publication.track, true);
          if (publication.kind === "audio" && publication.track) void startMicMeter(publication.track);
        });
        room.on(RoomEvent.LocalTrackUnpublished, (publication) => {
          if (publication.track) removeTrack(publication.track);
          if (publication.kind === "audio") stopMicMeter();
          if (publication.source === "screen_share") setSharing(false);
        });
        room.on(RoomEvent.ActiveSpeakersChanged, (participants) => {
          const identity = room?.localParticipant?.identity;
          setSpeaking(!!identity && participants.some((participant) => participant.identity === identity));
        });
        room.on(RoomEvent.Reconnecting, () => setConnection("reconnecting"));
        room.on(RoomEvent.Reconnected, () => {
          setConnection("connected");
          setConnectionError("");
        });
        room.on(RoomEvent.Disconnected, () => {
          if (!cancelled) setConnection("disconnected");
          setSpeaking(false);
        });
        room.on(RoomEvent.ConnectionStateChanged, (state) => {
          if (cancelled) return;
          if (state === "connected") setConnection("connected");
          else if (state === "reconnecting") setConnection("reconnecting");
          else if (state === "disconnected" && connection !== "error") setConnection("disconnected");
        });
        room.on(RoomEvent.DataReceived, (payload, _from, _kind, topic) => {
          try {
            const msg = JSON.parse(new TextDecoder().decode(payload));
            if (topic === "captions") setCaption(`${msg.name || "Speaker"}: ${msg.text || ""}`);
            if (topic === "breakout" && msg.type === "breakout_assigned" && msg.breakout_id) {
              onBreakoutAssigned?.(msg.breakout_id, msg.name || "Breakout room");
            }
            if (topic === "breakout" && msg.type === "breakout_closing") {
              setReturnCountdown(Number.isFinite(msg.seconds) ? msg.seconds : 0);
            }
          } catch { /* ignore malformed data messages */ }
        });

        await room.connect(join.url, join.token);
        if (cancelled) {
          await room.disconnect();
          return;
        }
        setConnection("connected");
        setAudioBlocked(!room.canPlaybackAudio);

        if (devices.cam) {
          try {
            await room.localParticipant.setCameraEnabled(true);
            if (!cancelled) setCam(true);
          } catch {
            setMediaError("The camera could not be started.");
          }
        }

        if (devices.mic && !join.start_muted) {
          setMicBusy(true);
          try {
            await room.localParticipant.setMicrophoneEnabled(true);
            if (!cancelled) setMic(true);
          } catch (error) {
            if (!cancelled) {
              setMic(false);
              stopMicMeter();
              setMediaError(mediaMessage(error, "microphone"));
            }
          } finally {
            if (!cancelled) setMicBusy(false);
          }
        }
      } catch (error) {
        if (!cancelled) {
          setConnection("error");
          setConnectionError(connectionMessage(error, join.url));
        }
      }
    }

    connect();
    return () => {
      cancelled = true;
      attachedTracks.current.forEach((track) => {
        try { track.detach().forEach((element) => element.remove()); } catch { /* already detached */ }
      });
      attachedTracks.current.clear();
      stopMicMeter(false);
      room?.disconnect();
      if (roomRef.current === room) roomRef.current = null;
    };
  }, [join, onBreakoutAssigned, attempt, devices]);

  useEffect(() => {
    if (returnCountdown === null) return undefined;
    if (returnCountdown <= 0) {
      onReturnToMain?.();
      return undefined;
    }
    const timer = window.setTimeout(() => setReturnCountdown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [returnCountdown, onReturnToMain]);

  async function toggleMic() {
    if (!connected || micBusy || !roomRef.current) return;
    const next = !mic;
    setMicBusy(true);
    setMediaError("");
    try {
      await roomRef.current.localParticipant.setMicrophoneEnabled(next);
      setMic(next);
    } catch (error) {
      setMediaError(mediaMessage(error, "microphone"));
      if (next) { setMic(false); stopMicMeter(); }
    } finally {
      setMicBusy(false);
    }
  }

  async function toggleShare() {
    if (!connected || !roomRef.current) return;
    setMediaError("");
    try {
      await roomRef.current.localParticipant.setScreenShareEnabled(!sharing);
      setSharing(!sharing);
    } catch (error) {
      if (error?.name !== "NotAllowedError") setMediaError("Screen sharing is not available in this browser.");
    }
  }

  async function toggleCam() {
    if (!connected || camBusy || !roomRef.current) return;
    const next = !cam;
    setCamBusy(true);
    setMediaError("");
    try {
      await roomRef.current.localParticipant.setCameraEnabled(next);
      setCam(next);
    } catch (error) {
      setMediaError(mediaMessage(error, "camera"));
      if (next) setCam(false);
    } finally {
      setCamBusy(false);
    }
  }

  const connectionLabel = {
    connecting: "Connecting to room…",
    connected: "Connected",
    reconnecting: "Connection interrupted · reconnecting…",
    disconnected: "Disconnected from room",
    error: "Room connection failed",
  }[connection];

  if (!devices) return <PreJoin onReady={(choice) => { savedDevices = choice; setDevices(choice); }} />;

  return (
    <div className="live">
      {join.recording && connected && !mic && <p className="live__warning" role="status">Your mic is off, so nothing you say is being recorded.</p>}
      <div className="live__bar">
        <div className="live__status-block">
          <span className={`live__connection live__connection--${connection}`}>
            <span className="live__connection-dot" />{connectionLabel}
          </span>
          {connected && <RoomExtras onMic={toggleMic} onCam={toggleCam} />}
          <span className="live__identity">You are {join.display_name} · {join.role}{isBreakout ? " · breakout room" : ""}</span>
        </div>
        <span className="live__buttons">
          <button className="small-action" onClick={toggleMic} disabled={!connected || micBusy} aria-busy={micBusy}>
            {micBusy ? <><span className="live__spinner" aria-hidden="true" /> Enabling mic…</> : mic ? "Mute mic" : "Unmute mic"}
          </button>
          <button className="small-action" onClick={toggleCam} disabled={!connected || camBusy} aria-busy={camBusy}>
            {camBusy ? <><span className="live__spinner" aria-hidden="true" /> Enabling camera…</> : cam ? "Camera off" : "Camera on"}
          </button>
          <button className="small-action" onClick={toggleShare} disabled={!connected}>{sharing ? "Stop sharing" : "Share screen"}</button>
          {audioBlocked && <button className="small-action" onClick={() => roomRef.current?.startAudio()}>Click to hear others</button>}
          {isBreakout && onReturnToMain && <button className="small-action" onClick={onReturnToMain}>Return to main room</button>}
          {(connection === "error" || connection === "disconnected") && <button className="small-action" onClick={() => setAttempt((value) => value + 1)}>Retry connection</button>}
          <button className="small-action" onClick={onLeave}>Leave</button>
        </span>
      </div>

      <div className="live__device-strip">
        <div className={`live__mic-state${mic ? " is-on" : ""}${micActive ? " is-speaking" : ""}`}>
          <span className="live__mic-icon" aria-hidden="true">{mic ? "●" : "○"}</span>
          <span>{mic ? (micActive ? "Microphone active" : "Microphone on · no input") : "Microphone off"}</span>
          <span className="live__mic-meter" role="img" aria-label={`Microphone input level ${Math.round(micLevel * 100)} percent`}>
            {Array.from({ length: 5 }, (_, index) => <i key={index} style={{ height: `${4 + Math.min(1, micLevel * (0.9 + index * 0.08)) * 12}px` }} />)}
          </span>
        </div>
        <span className="live__camera-state">{cam ? "Camera enabled" : "Camera off"}</span>
      </div>

      {connectionError && <div className="live__notice live__notice--error" role="alert">
        <strong>Room connection issue</strong><p>{connectionError}</p>
        <small>For local Docker development, the browser-facing URL should normally be ws://localhost:7880. The backend's internal API URL is a different setting.</small>
      </div>}
      {mediaError && <div className="live__notice live__notice--error" role="alert">{mediaError}</div>}
      {join.recording && join.recording_notice && <p className="muted">{join.recording_notice}</p>}
      {returnCountdown !== null && <p className="live__caption">Breakout rooms are closing. Returning to the main room in {returnCountdown}s.</p>}

      <div className={`live__stage${videoCount === 0 ? " is-empty" : ""}`} ref={stage} aria-label="Meeting video area" />
      <div className="live__audio-host" ref={audioHost} aria-hidden="true" />
      {caption && <p className="live__caption">{caption}</p>}
    </div>
  );
}
