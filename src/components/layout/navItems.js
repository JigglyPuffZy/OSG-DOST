import { Archive, Briefcase, LayoutDashboard, Settings } from "lucide-react"

export const NAV_ITEMS = [
  { id: "dashboard", labelKey: "nav.home", icon: LayoutDashboard },
  { id: "cases", labelKey: "nav.cases", icon: Briefcase },
  { id: "archived", labelKey: "nav.archived", icon: Archive },
  { id: "settings", labelKey: "nav.settings", icon: Settings },
]
