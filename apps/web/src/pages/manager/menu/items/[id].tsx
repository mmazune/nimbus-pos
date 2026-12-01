import { useRouter } from "next/router";

import { MenuItemScreen } from "@/screens/manager/MenuItemScreen";

/** A menu item and its recipe (drawings Manager-Item, Manager-Item-Servings). */
export default function ManagerMenuItemPage() {
  const { query } = useRouter();
  return typeof query.id === "string" ? <MenuItemScreen key={query.id} itemId={query.id} /> : null;
}
