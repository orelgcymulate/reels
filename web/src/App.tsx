import { useRef, useState } from "react";
import {
  createReel,
  generate,
  getReel,
  uploadImage,
  type Overlay,
  type ReelStatus,
  type Style,
} from "./api";

const PHOTO_COUNT = 10;
const STYLES: { id: Style; label: string; blurb: string }[] = [
  { id: "romantic", label: "Romantic", blurb: "Soft fades · serif type" },
  { id: "upbeat", label: "Upbeat", blurb: "Slides & wipes · bold" },
  { id: "classic", label: "Classic", blurb: "Elegant fades · timeless" },
];

type Step = "select" | "setup" | "progress" | "done";

interface Pic {
  file: File;
  url: string;
}

export function App() {
  const [step, setStep] = useState<Step>("select");
  const [pics, setPics] = useState<Pic[]>([]);
  const [style, setStyle] = useState<Style>("romantic");
  const [overlay, setOverlay] = useState<Overlay>({});
  const [status, setStatus] = useState<ReelStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dragIndex = useRef<number | null>(null);

  function onPick(files: FileList | null) {
    if (!files) return;
    const next = Array.from(files)
      .slice(0, PHOTO_COUNT)
      .map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPics(next);
  }

  function reorder(from: number, to: number) {
    setPics((cur) => {
      const copy = [...cur];
      const [m] = copy.splice(from, 1);
      copy.splice(to, 0, m);
      return copy;
    });
  }

  async function start() {
    setError(null);
    try {
      const { reelId, uploads } = await createReel({ style, overlay });
      // upload in displayed (storytelling) order
      await Promise.all(pics.map((p, i) => uploadImage(uploads[i].putUrl, p.file)));
      await generate(reelId);
      setStep("progress");
      poll(reelId);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function poll(reelId: string) {
    const tick = async () => {
      try {
        const s = await getReel(reelId);
        setStatus(s);
        if (s.status === "completed") return setStep("done");
        if (s.status === "failed") {
          setError(s.error ?? "Render failed");
          return setStep("setup");
        }
        setTimeout(tick, 1500);
      } catch (e) {
        setError((e as Error).message);
      }
    };
    tick();
  }

  return (
    <div className="app">
      <header>
        <h1>Create Reel</h1>
        <p>10 photos → a cinematic 9:16 video</p>
      </header>

      {error && <div className="error">{error}</div>}

      {step === "select" && (
        <Selector pics={pics} onPick={onPick} reorder={reorder} dragIndex={dragIndex}
          onNext={() => setStep("setup")} />
      )}

      {step === "setup" && (
        <Setup
          style={style} setStyle={setStyle}
          overlay={overlay} setOverlay={setOverlay}
          onBack={() => setStep("select")} onGenerate={start}
        />
      )}

      {step === "progress" && <Progress status={status} />}

      {step === "done" && status?.videoUrl && (
        <Result url={status.videoUrl} duration={status.durationSec}
          onRestart={() => { setStep("select"); setPics([]); setStatus(null); }} />
      )}
    </div>
  );
}

function Selector(props: {
  pics: Pic[];
  onPick: (f: FileList | null) => void;
  reorder: (from: number, to: number) => void;
  dragIndex: React.MutableRefObject<number | null>;
  onNext: () => void;
}) {
  const { pics, onPick, reorder, dragIndex, onNext } = props;
  const ready = pics.length === PHOTO_COUNT;
  return (
    <section>
      <label className="picker">
        <input type="file" accept="image/*" multiple
          onChange={(e) => onPick(e.target.files)} />
        <span>Choose {PHOTO_COUNT} photos</span>
      </label>
      <p className={ready ? "hint ok" : "hint"}>
        {pics.length}/{PHOTO_COUNT} selected{ready ? " · drag to reorder" : ""}
      </p>
      <div className="grid">
        {pics.map((p, i) => (
          <div key={p.url} className="thumb" draggable
            onDragStart={() => (dragIndex.current = i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIndex.current !== null) reorder(dragIndex.current, i);
              dragIndex.current = null;
            }}>
            <img src={p.url} alt="" />
            <span className="num">{i + 1}</span>
          </div>
        ))}
      </div>
      <button disabled={!ready} onClick={onNext}>Continue</button>
    </section>
  );
}

function Setup(props: {
  style: Style;
  setStyle: (s: Style) => void;
  overlay: Overlay;
  setOverlay: (o: Overlay) => void;
  onBack: () => void;
  onGenerate: () => void;
}) {
  const { style, setStyle, overlay, setOverlay, onBack, onGenerate } = props;
  return (
    <section>
      <h2>Style</h2>
      <div className="styles">
        {STYLES.map((s) => (
          <button key={s.id}
            className={`style ${style === s.id ? "active" : ""}`}
            onClick={() => setStyle(s.id)}>
            <strong>{s.label}</strong>
            <small>{s.blurb}</small>
          </button>
        ))}
      </div>

      <h2>Text (optional)</h2>
      <input placeholder="Couple names — e.g. Alex & Sam"
        value={overlay.names ?? ""}
        onChange={(e) => setOverlay({ ...overlay, names: e.target.value })} />
      <input placeholder="Date — e.g. 06 · 22 · 2026"
        value={overlay.date ?? ""}
        onChange={(e) => setOverlay({ ...overlay, date: e.target.value })} />
      <input placeholder="Caption (optional)"
        value={overlay.caption ?? ""}
        onChange={(e) => setOverlay({ ...overlay, caption: e.target.value })} />

      <div className="row">
        <button className="ghost" onClick={onBack}>Back</button>
        <button onClick={onGenerate}>Generate Reel</button>
      </div>
    </section>
  );
}

const STAGE_LABEL: Record<string, string> = {
  queued: "Queued…",
  analyzing: "Analyzing photos…",
  rendering: "Rendering your reel…",
};

function Progress({ status }: { status: ReelStatus | null }) {
  const pct = status?.progress ?? 0;
  const label = STAGE_LABEL[status?.status ?? "queued"] ?? "Working…";
  return (
    <section className="center">
      <div className="ring" style={{ ["--pct" as string]: `${pct}` }}>
        <span>{pct}%</span>
      </div>
      <p>{label}</p>
    </section>
  );
}

function Result(props: { url: string; duration?: number; onRestart: () => void }) {
  return (
    <section className="center">
      <video src={props.url} controls autoPlay loop playsInline className="player" />
      <div className="row">
        <a className="btn" href={props.url} download="reel.mp4">Download MP4</a>
        <button className="ghost" onClick={props.onRestart}>Make another</button>
      </div>
      {props.duration && <p className="hint">{props.duration.toFixed(1)}s · 9:16</p>}
    </section>
  );
}
