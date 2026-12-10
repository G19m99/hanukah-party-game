import { useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { openProjector, type GameState } from "./Admin";
import HeaderTools from "./HeaderTools";
import { resizeImage } from "./resizeImage";

/** Text/number input that saves on blur or Enter, and follows server changes when not focused. */
function SavedInput(props: {
  value: string | number;
  onSave: (v: string) => void;
  type?: "text" | "number";
  className?: string;
  min?: number;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState(String(props.value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(String(props.value));
  }, [props.value]);
  const commit = () => {
    if (draft !== String(props.value)) props.onSave(draft);
  };
  return (
    <input
      className={props.className}
      type={props.type ?? "text"}
      min={props.min}
      aria-label={props["aria-label"]}
      value={draft}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        commit();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

export function TeamColumn({ state, team }: { state: GameState; team: 0 | 1 }) {
  const updateSettings = useMutation(api.game.updateSettings);
  const addPlayer = useMutation(api.game.addPlayer);
  const removePlayer = useMutation(api.game.removePlayer);
  const setPlayerTeam = useMutation(api.game.setPlayerTeam);
  const [name, setName] = useState("");
  const players = state.players.filter((p) => p.team === team);
  const other = (1 - team) as 0 | 1;

  return (
    <section className={`team-col team-${team}`}>
      <SavedInput
        className="team-name"
        aria-label={`Team ${team + 1} name`}
        value={state.game.teamNames[team]}
        onSave={(v) => {
          const names = [...state.game.teamNames];
          names[team] = v.trim() || `Team ${team + 1}`;
          void updateSettings({ teamNames: names });
        }}
      />
      <form
        className="add-player"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          void addPlayer({ name, team });
          setName("");
        }}
      >
        <input
          placeholder="Add a name and press Enter"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </form>
      <ul className="player-list">
        {players.map((p) => (
          <li key={p._id}>
            <span>{p.name}</span>
            <button
              className="ghost"
              title={`Move to ${state.game.teamNames[other]}`}
              onClick={() => void setPlayerTeam({ id: p._id, team: other })}
            >
              {team === 0 ? "→" : "←"}
            </button>
            <button className="ghost" title="Remove" onClick={() => void removePlayer({ id: p._id })}>
              ✕
            </button>
          </li>
        ))}
        {players.length === 0 && <li className="empty">No one on this team yet.</li>}
      </ul>
    </section>
  );
}

async function fileHash(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function Photos({ state }: { state: GameState }) {
  const generateUploadUrl = useMutation(api.game.generateUploadUrl);
  const addPhoto = useMutation(api.game.addPhoto);
  const removePhoto = useMutation(api.game.removePhoto);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [skipped, setSkipped] = useState<{ unreadable: string[]; duplicate: string[]; failed: string[] }>({
    unreadable: [],
    duplicate: [],
    failed: [],
  });
  const [dragging, setDragging] = useState(false);

  async function upload(files: File[]) {
    const report = { unreadable: [] as string[], duplicate: [] as string[], failed: [] as string[] };
    setSkipped(report);
    setProgress({ done: 0, total: files.length });
    const seen = new Set(state.photos.map((p) => p.hash).filter(Boolean));
    let done = 0;
    const queue = [...files];
    async function worker() {
      for (let file = queue.shift(); file; file = queue.shift()) {
        const hash = await fileHash(file);
        if (seen.has(hash)) {
          report.duplicate.push(file.name);
        } else {
          seen.add(hash);
          let blob: Blob | null = null;
          try {
            blob = await resizeImage(file);
          } catch {
            report.unreadable.push(file.name);
          }
          if (blob) {
            try {
              const url = await generateUploadUrl();
              const res = await fetch(url, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
              if (!res.ok) throw new Error(`upload ${res.status}`);
              const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
              const { duplicate } = await addPhoto({ storageId, hash });
              if (duplicate) report.duplicate.push(file.name);
            } catch {
              report.failed.push(file.name);
            }
          }
        }
        done++;
        setProgress({ done, total: files.length });
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    setProgress(null);
    setSkipped({ ...report });
  }

  return (
    <section className="photos">
      <div className="photos-head">
        <h2>Photos</h2>
        <span className="muted">{state.photos.length} uploaded</span>
      </div>
      <label
        className={`dropzone ${dragging ? "dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void upload([...e.dataTransfer.files]);
        }}
      >
        <input
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            void upload([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        {progress ? `Uploading ${progress.done} of ${progress.total}…` : "Drop photos here, or click to choose"}
      </label>
      {skipped.unreadable.length > 0 && (
        <p className="warn">
          Couldn't read: {skipped.unreadable.join(", ")}. iPhone HEIC photos need converting to JPG first.
        </p>
      )}
      {skipped.duplicate.length > 0 && (
        <p className="muted">Skipped, already uploaded: {skipped.duplicate.join(", ")}.</p>
      )}
      {skipped.failed.length > 0 && (
        <p className="warn">
          Upload failed (check the internet connection, then drop them again): {skipped.failed.join(", ")}.
        </p>
      )}
      <div className="thumbs">
        {state.photos.map((p) => (
          <div key={p._id} className="thumb">
            {p.url && <img src={p.url} alt="" />}
            <button className="thumb-x" title="Remove photo" onClick={() => void removePhoto({ id: p._id })}>
              ✕
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Setup({ state }: { state: GameState }) {
  const updateSettings = useMutation(api.game.updateSettings);
  const startGame = useMutation(api.game.startGame);
  const [error, setError] = useState("");
  const { game, photos, players } = state;
  const pairs = Math.min(game.boardPairs, photos.length);
  const emptyTeam = [0, 1].find((t) => !players.some((p) => p.team === t));

  return (
    <div className="admin setup">
      <header className="setup-head">
        <SavedInput
          className="party-title"
          aria-label="Party title"
          value={game.title}
          onSave={(v) => void updateSettings({ title: v.trim() || "Chanukah Photo Match" })}
        />
        <button className="secondary" onClick={openProjector}>
          Open projector window
        </button>
        <HeaderTools />
      </header>

      <div className="teams">
        <TeamColumn state={state} team={0} />
        <TeamColumn state={state} team={1} />
      </div>

      <Photos state={state} />

      <footer className="setup-foot">
        <label>
          Pairs on the board
          <SavedInput
            type="number"
            min={1}
            value={game.boardPairs}
            onSave={(v) => void updateSettings({ boardPairs: Number(v) || 1 })}
          />
        </label>
        <label>
          Points per match
          <SavedInput
            type="number"
            min={0}
            value={game.pointsPerMatch}
            onSave={(v) => void updateSettings({ pointsPerMatch: Number(v) || 0 })}
          />
        </label>
        <p className="muted board-note">
          {photos.length === 0
            ? "Upload photos to build the board."
            : `${pairs * 2} cards (${pairs} photos, each twice)` +
              (photos.length > game.boardPairs ? `, picked at random from ${photos.length}.` : ".")}
          {emptyTeam !== undefined && ` ${game.teamNames[emptyTeam]} has no players yet.`}
        </p>
        <button
          className="primary"
          disabled={photos.length === 0}
          onClick={() => {
            setError("");
            startGame().catch((e: Error) => setError(e.message));
          }}
        >
          Start game
        </button>
        {error && <p className="warn">{error}</p>}
      </footer>
    </div>
  );
}
