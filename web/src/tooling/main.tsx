// 工作台（npm run workbench）與證據頁（npm run evidence）。資料由 Node 腳本嵌在頁面裡，這裡只負責畫。
import { mount } from "../ui/index.ts";
import { Workbench, type WorkbenchData } from "./workbench.tsx";
import { Evidence, type EvidenceData } from "./evidence.tsx";

type Data = ({ page: "workbench" } & WorkbenchData) | ({ page: "evidence" } & EvidenceData);

const data: Data = JSON.parse(document.getElementById("kit-data")!.textContent!);
mount(() => (data.page === "workbench" ? <Workbench {...data} /> : <Evidence {...data} />));
