/**
 * The laptop kit (T10, 1 Dec 2026): the back office's top bar, control panel,
 * data table, stat row and side panel, from the drawings Manager-Today,
 * Manager-Menu-List, Manager-Approvals and Accountant-Costs. Same tokens as the
 * touch kit; exported here so `components/kit/index.ts` (T8's) stays untouched.
 */
export { AppBar, type AppBarItem, type AppBarProps } from "./AppBar";
export { ControlPanel, type ControlPanelProps, type Crumb } from "./ControlPanel";
export { DataTable, type DataColumn, type DataRow, type DataTableProps } from "./DataTable";
export { Fact, SidePanel, type SidePanelProps } from "./SidePanel";
export { StatRow, type Stat } from "./StatRow";
export { SelectInput, TextInput, type SelectInputProps, type SelectOption, type TextInputProps } from "./Inputs";
export { ShareRow, type ShareRowProps } from "./ShareRow";
export { BarRow } from "./BarRow";
export { SetupTile, SheetLayer, type SetupTileProps } from "./SetupTile";
