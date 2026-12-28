import type { EditSummary } from "../props";
import type { Tone } from "./session";

export const number = (n: number) => n.toLocaleString();
export const time = (ms: number) => new Date(ms).toLocaleTimeString();
export const dateTime = (ms: number) => new Date(ms).toLocaleString();
export const count = (n: number, what: string) => `${number(n)} ${what}${n === 1 ? "" : "s"}`;
export const splitNames = (text: string) => text.split(/[\s,]+/).filter(Boolean);
export const codeClass = (code: string) => ({ NOERROR: "good", NXDOMAIN: "warn", REFUSED: "warn" })[code] ?? "bad";

export function duration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
}

/** Queries a second: with a digit after the point while there are few. */
export const rate = (n: number) => (n < 10 ? n.toFixed(1) : number(Math.round(n)));
export const delay = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);
/** What the states of a node are called. */
export const STATES: Record<string, string> = { synced: "In sync", syncing: "Getting changes", offline: "Not connected", waiting: "Never connected" };

/** The address of a zone's page. */
export const zoneLink = (origin: string) => `/zone?${new URLSearchParams({ origin })}`;

/** What an edit did, in words. The SOA counts as one in and one out when its serial goes up. */
export function outcome(s: EditSummary, verb: string): string {
  const warnings = s.warnings.map(w => `\nWarning: ${w}`).join("");
  if (!s.added && !s.removed) return "Nothing to change." + warnings;
  const reverse = s.reverse.map(r => `\nReverse zone ${r.zone}: ${count(r.added, "record")} in, ${count(r.removed, "record")} out.`).join("");
  return `${verb} ${count(s.added, "record")} in, ${count(s.removed, "record")} out, serial ${s.serial}.${reverse}${warnings}`;
}

/** The same with its tone. News with a warning stays until someone closes it. */
export const report = (s: EditSummary, verb: string): [string, Tone] => [outcome(s, verb), s.warnings.length ? "warn" : "good"];

/** An example of the data of each record type. */
export const HINTS: Record<string, string> = {
  A: "192.0.2.80", AAAA: "2001:db8::80", CNAME: "www", ALIAS: "host.example.net.", DNAME: "other.example.", MX: "10 mail", TXT: '"some text"', NS: "ns1",
  SRV: "0 5 5060 host", CAA: '0 issue "ca.example.net"', PTR: "host.example.com.", SOA: "ns1 hostmaster 1 2h 30m 2w 5m", DS: "12345 13 2 digest in hex",
  HTTPS: '1 . alpn="h2,h3"', SVCB: '1 host alpn="h2" port=8443', TLSA: "3 1 1 digest in hex", SSHFP: "4 2 fingerprint in hex",
  NAPTR: '100 10 "u" "E2U+sip" "!^.*$!sip:info@example.com!" .',
};
export const TYPES = Object.keys(HINTS);
