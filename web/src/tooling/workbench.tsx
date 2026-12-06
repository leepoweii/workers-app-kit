import { useState } from "react";
import { Badge, Banner, Button, Card, Heading, Link, MetadataList, MetadataListItem, Page, PageSection, Stack, Table, Text, TextArea } from "../ui/index.ts";
import { sendDecision } from "../kit.ts";
import type { Model } from "../../../scripts/model.ts";
import type { Summary } from "../../../scripts/evidence-lib.ts";
import { STATUS, type Status } from "./status.ts";

type Decision = { target: string; type: "confirm" | "comment"; text: string; at: string };
export type WorkbenchData = {
  model: Model | null;
  modelError: string | null;
  decisions: { file: string; decision: Decision | null; error?: string }[];
  evidence: Summary | null;
};

function Decide({ target, decisions }: { target: string; decisions: Decision[] }) {
  const mine = decisions.filter((d) => d.target === target);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  async function send(type: "confirm" | "comment") {
    try {
      await sendDecision(target, type, type === "comment" ? text : "");
      location.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Stack gap={3}>
      {mine.some((d) => d.type === "confirm") && <Badge variant="success" label="已確認" />}
      {mine
        .filter((d) => d.type === "comment")
        .map((d) => (
          <Stack key={d.at} gap={0.5}>
            <Text as="p">{d.text}</Text>
            <Text type="supporting" color="secondary">
              {d.at}
            </Text>
          </Stack>
        ))}
      <Stack direction="horizontal" gap={2} wrap="wrap">
        <Button label="確認" variant="primary" size="sm" clickAction={() => send("confirm")} />
        <Button label={open ? "收起留言" : "留言"} size="sm" onClick={() => setOpen(!open)} aria-expanded={open} />
      </Stack>
      {open && (
        <Stack gap={2}>
          <TextArea label="留言" isLabelHidden placeholder="哪裡不對、要改成什麼" value={text} onChange={setText} rows={3} width="100%" />
          <Stack direction="horizontal" gap={2}>
            <Button label="送出留言" size="sm" clickAction={() => send("comment")} isDisabled={text.trim() === ""} />
          </Stack>
        </Stack>
      )}
      {error && <Banner status="error" title={error} />}
    </Stack>
  );
}

function Gwt({ given, when, then }: { given: string; when: string; then: string }) {
  return (
    <MetadataList>
      <MetadataListItem label="前提">{given}</MetadataListItem>
      <MetadataListItem label="動作">{when}</MetadataListItem>
      <MetadataListItem label="結果">{then}</MetadataListItem>
    </MetadataList>
  );
}

export function Workbench({ model, modelError, decisions: all, evidence }: WorkbenchData) {
  if (!model) {
    return (
      <Page title="工作台">
        <Banner status="error" title="docs/model.json 讀不到" description={modelError ?? ""} />
      </Page>
    );
  }
  const ds = all.flatMap((x) => (x.decision ? [x.decision] : []));
  const status = (id: string): Status => evidence?.scenarios.find((s) => s.id === id)?.status ?? "missing";
  const log = all
    .slice()
    .reverse()
    .map((x, i) => ({ id: String(i), at: x.decision?.at ?? x.file, target: x.decision?.target ?? "", type: x.decision ? (x.decision.type === "confirm" ? "確認" : "留言") : "壞掉的紀錄", text: x.decision?.text ?? x.error ?? "" }));

  return (
    <Page title="工作台" description={`每次重新整理都會重讀檔案。${evidence ? `最近一次證據：${evidence.at}` : "還沒有證據，跑 npm run evidence 會產生。"}`}>
      <PageSection title="目標">
        <Text as="p">{model.goal}</Text>
      </PageSection>

      <PageSection title="詞彙">
        {model.glossary.length ? (
          <MetadataList>
            {model.glossary.map((g) => (
              <MetadataListItem key={g.term} label={g.term}>
                {g.meaning}
              </MetadataListItem>
            ))}
          </MetadataList>
        ) : (
          <Text color="secondary">還沒有詞彙。</Text>
        )}
      </PageSection>

      <PageSection title="資料">
        {model.entities.length ? (
          model.entities.map((e) => (
            <Card key={e.id}>
              <Stack gap={3}>
                <Stack direction="horizontal" gap={2} wrap="wrap" align="center">
                  <Heading level={3}>{e.name}</Heading>
                  <Text type="code" color="secondary">
                    {e.id}
                  </Text>
                </Stack>
                <Table
                  idKey="name"
                  density="compact"
                  data={e.fields}
                  columns={[
                    { key: "name", header: "欄位" },
                    { key: "type", header: "型別" },
                    { key: "required", header: "必填", renderCell: (f) => (f.required ? "是" : "否") },
                    { key: "note", header: "說明", renderCell: (f) => f.note ?? "" },
                  ]}
                />
                {e.states?.length ? (
                  <Stack direction="horizontal" gap={1} wrap="wrap" align="center">
                    <Text color="secondary">狀態：</Text>
                    {e.states.map((s) => (
                      <Badge key={s} label={s} />
                    ))}
                  </Stack>
                ) : null}
                {e.relations?.length ? (
                  <Text color="secondary">
                    關聯：
                    {e.relations.map((r, i) => (
                      <span key={r.to + r.kind}>
                        {i > 0 && "、"}
                        {r.kind} → <Link href={`#${r.to}`}>{r.to}</Link>
                      </span>
                    ))}
                  </Text>
                ) : null}
                <Decide target={e.id} decisions={ds} />
              </Stack>
            </Card>
          ))
        ) : (
          <Text color="secondary">還沒有資料。</Text>
        )}
      </PageSection>

      <PageSection title="規則">
        {model.rules.length ? (
          model.rules.map((r) => (
            <Card key={r.id}>
              <Stack gap={3}>
                <Heading level={3}>{r.id}</Heading>
                <Text as="p">{r.text}</Text>
                <Text color="secondary">
                  對應情境：
                  {r.scenarios.map((s, i) => (
                    <span key={s}>
                      {i > 0 && "、"}
                      <Link href={`#${s}`}>{s}</Link>
                    </span>
                  ))}
                </Text>
                <Decide target={r.id} decisions={ds} />
              </Stack>
            </Card>
          ))
        ) : (
          <Text color="secondary">還沒有規則。</Text>
        )}
      </PageSection>

      <PageSection title="情境">
        {model.scenarios.map((s) => (
          <Card key={s.id}>
            <Stack gap={3}>
              <Stack direction="horizontal" gap={2} wrap="wrap" align="center">
                <Heading level={3}>
                  {s.id} {s.title}
                </Heading>
                {s.kind === "error" && <Badge variant="warning" label="出錯情境" />}
                <Badge variant={STATUS[status(s.id)].variant} label={STATUS[status(s.id)].label} />
              </Stack>
              <Gwt given={s.given} when={s.when} then={s.then} />
              <Decide target={s.id} decisions={ds} />
            </Stack>
          </Card>
        ))}
      </PageSection>

      <PageSection title="決定紀錄">
        {log.length ? (
          <Table
            idKey="id"
            density="compact"
            data={log}
            columns={[
              { key: "at", header: "時間" },
              { key: "target", header: "對象" },
              { key: "type", header: "種類" },
              { key: "text", header: "內容" },
            ]}
          />
        ) : (
          <Text color="secondary">還沒有紀錄。</Text>
        )}
      </PageSection>
    </Page>
  );
}

