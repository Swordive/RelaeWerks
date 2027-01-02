import { useEffect, useRef, useState } from "react";

/** Check the camera and microphone, and pick devices, before entering the room. */
export default function PreJoin({ onReady }) {
  const video = useRef(null);
  const [choice, setChoice] = useState({ mic: true, cam: false, micId: "", camId: "" });
  const [devices, setDevices] = useState([]);
  const [level, setLevel] = useState(0);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const set = (patch) => setChoice((c) => ({ ...c, ...patch }));

  useEffect(() => {
    let stream, audio, timer, stopped = false;
    setProblem("");
    setLevel(0);
    async function open(kind, id) {
      try {
        const got = await navigator.mediaDevices.getUserMedia({ [kind]: id ? { deviceId: { exact: id } } : true });
        if (stopped) { got.getTracks().forEach((t) => t.stop()); return; }
        got.getTracks().forEach((t) => stream.addTrack(t));
        if (kind === "video" && video.current) video.current.srcObject = stream;
        if (kind === "audio") {
          audio = new AudioContext();
          const meter = audio.createAnalyser();
          audio.createMediaStreamSource(got).connect(meter);
          const data = new Uint8Array(meter.fftSize);
          timer = setInterval(() => {
            meter.getByteTimeDomainData(data);
            setLevel(Math.min(100, Math.max(...data.map((v) => Math.abs(v - 128))) * 2));
          }, 120);
        }
        setDevices(await navigator.mediaDevices.enumerateDevices());
      } catch (error) {
        const what = kind === "audio" ? "Microphone" : "Camera";
        setProblem(error?.name === "NotAllowedError"
          ? `${what} is blocked. Use the icon left of the address bar to allow it, then press Try again.`
          : `${what} could not be opened. Check it is plugged in and not used by another app.`);
      }
    }
    if (!navigator.mediaDevices) { setProblem("This page needs https or localhost to use your microphone."); return undefined; }
    stream = new MediaStream();
    if (choice.mic) open("audio", choice.micId);
    if (choice.cam) open("video", choice.camId);
    return () => { stopped = true; clearInterval(timer); audio?.close(); stream.getTracks().forEach((t) => t.stop()); };
  }, [choice.mic, choice.cam, choice.micId, choice.camId, attempt]);

  const picker = (kind, key, label) => (
    <label><span className="label">{label}</span>
      <select value={choice[key]} onChange={(e) => set({ [key]: e.target.value })}>
        <option value="">Default</option>
        {devices.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== "default").map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || label}</option>)}
      </select>
    </label>
  );

  return (
    <div className="live prejoin">
      <strong>Check your setup</strong>
      <div className="prejoin__preview">{choice.cam ? <video ref={video} autoPlay muted playsInline /> : <span>Camera is off</span>}</div>
      <meter min="0" max="100" value={level} aria-label="Microphone level" />
      <p className="muted">{choice.mic ? "Say something. The bar should move." : "Your microphone will start off."}</p>
      {problem && <p className="form-error">{problem} <button type="button" className="small-action" onClick={() => setAttempt((n) => n + 1)}>Try again</button></p>}
      {picker("audioinput", "micId", "Microphone")}
      {picker("videoinput", "camId", "Camera")}
      <div className="prejoin__buttons">
        <button type="button" className="small-action" onClick={() => set({ mic: !choice.mic })}>{choice.mic ? "Turn mic off" : "Turn mic on"}</button>
        <button type="button" className="small-action" onClick={() => set({ cam: !choice.cam })}>{choice.cam ? "Turn camera off" : "Turn camera on"}</button>
        <button type="button" className="small-action" onClick={() => onReady(choice)}>Enter meeting</button>
      </div>
    </div>
  );
}
