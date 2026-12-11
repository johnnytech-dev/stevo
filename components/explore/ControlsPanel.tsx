import { Gamepad2, Keyboard, MessageCircle, Smartphone, type LucideIcon } from "lucide-react";

type Row = [keys: string, action: string];

const KEYBOARD: Row[] = [
  ["W A S D / Arrow keys", "Drive and steer"],
  ["Shift (hold)", "Boost"],
  ["Space", "Jump"],
  ["Ctrl or B (hold)", "Brake"],
  ["Enter", "Open the stop you're parked at or next to"],
  ["R", "Reset the rover to the last safe spot"],
  ["H", "Honk"],
  ["M", "Sound on/off"],
  ["N", "Map"],
  ["Drag with the mouse", "Rotate the camera"],
  ["Mouse wheel", "Zoom the camera"],
  ["Esc", "Close the open panel or the AI guide"],
];

const TOUCH: Row[] = [
  ["Drag one finger on the world", "Drive: up/down for speed, left/right to steer"],
  ["On-screen arrows", "Drive and steer (hold)"],
  ["Two fingers: drag", "Rotate the camera"],
  ["Two fingers: pinch", "Zoom the camera"],
  ["Tap the rover", "Jump"],
  ["Lightning / up-arrow buttons", "Boost (hold) / Jump"],
  ["Circular-arrow button", "Reset the rover"],
];

const GAMEPAD: Row[] = [
  ["Left stick", "Steer"],
  ["Right trigger (RT / R2)", "Accelerate"],
  ["Left trigger (LT / L2)", "Brake, then reverse"],
  ["Right stick", "Rotate the camera"],
  ["A / Cross", "Jump"],
  ["B / Circle (hold)", "Brake"],
  ["X / Square (hold)", "Boost"],
  ["Y / Triangle", "Open the nearby stop"],
  ["Start / Options", "Options menu"],
];

const GUIDE_AND_VOICE: Row[] = [
  ["Chat button / Ask AI", "Ask the AI guide about Steven's work (answers come from this portfolio)"],
  ["Mic button", "Voice command: \u201cgo to projects\u201d, \u201copen contact\u201d, \u201chonk\u201d, \u201creset\u201d, \u201cmute\u201d, \u201cunmute\u201d, \u201cboost\u201d"],
  ["Mic in the chat box", "Speak a question instead of typing it"],
];

function Table({ title, icon: Icon, rows }: { title: string; icon: LucideIcon; rows: Row[] }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-100">
        <Icon className="size-4 text-cyan-300" aria-hidden="true" />
        {title}
      </h3>
      <table className="w-full text-left text-sm">
        <thead className="sr-only">
          <tr>
            <th scope="col">Input</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([keys, action]) => (
            <tr key={keys} className="border-t border-slate-800 align-top">
              <th scope="row" className="py-2 pr-3 font-mono text-xs font-normal whitespace-nowrap text-cyan-200">
                {keys}
              </th>
              <td className="py-2 text-slate-300">{action}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function ControlsPanel() {
  return (
    <div>
      <Table title="Keyboard and mouse" icon={Keyboard} rows={KEYBOARD} />
      <Table title="Touch screen" icon={Smartphone} rows={TOUCH} />
      <Table title="Gamepad" icon={Gamepad2} rows={GAMEPAD} />
      <p className="mt-4 text-xs text-slate-500">Gamepads are detected once you press a button.</p>
      <Table title="AI guide and voice" icon={MessageCircle} rows={GUIDE_AND_VOICE} />
      <p className="mt-4 text-xs text-slate-500">
        Voice control uses your browser&apos;s speech recognition and is hidden where it isn&apos;t supported (for example
        Firefox).
      </p>
    </div>
  );
}
