/** Names for the parts of the generated page types. */
import type { AccessPage, FleetPage, OverviewPage, QueriesPage, ZonePage, ZonesPage } from "../props";

export type Shell = OverviewPage["shell"];
export type Traffic = OverviewPage["traffic"];
export type Point = Traffic["points"][number];
export type ZoneRow = ZonesPage["zones"][number];
export type Copy = ZonesPage["copies"][number];
export type Change = ZonesPage["changes"][number];
export type ZoneRecord = ZonePage["records"][number];
export type Signing = NonNullable<ZonePage["signing"]>;
export type Query = QueriesPage["queries"][number];
export type Key = AccessPage["keys"][number];
export type Host = AccessPage["hosts"][number];
export type Node = FleetPage["nodes"][number];
