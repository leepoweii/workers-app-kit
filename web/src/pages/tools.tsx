// 操作台：依每個功能登記的輸入格式自動產生表單，畫面還沒做好的功能可以先在這裡試。
import { useEffect, useState } from "react";
import { Badge, Button, Card, CheckboxInput, Heading, Json, NumberInput, Page, Selector, Stack, StateView, Text, TextArea, TextInput, type ViewState } from "../ui/index.ts";
import { adminLogout, callAction, isAdminRemembered, listActions, type ActionInfo, type JsonSchema } from "../kit.ts";

export const title = "操作台";

type Values = Record<string, unknown>;

function Field({ name, schema, required, value, onChange }: { name: string; schema: JsonSchema; required: boolean; value: unknown; onChange: (v: unknown) => void }) {
  const label = schema.description ?? name;
  const common = { label, isOptional: !required, width: "100%" } as const;
  if (schema.enum) {
    return <Selector {...common} options={schema.enum.map(String)} value={value === undefined ? undefined : String(value)} onChange={(v) => onChange(v ?? undefined)} placeholder="請選擇" />;
  }
  if (schema.type === "boolean") return <CheckboxInput label={label} value={value === true} onChange={(v) => onChange(v)} />;
  if (schema.type === "number" || schema.type === "integer") {
    return <NumberInput label={label} isOptional={!required} value={(value as number | undefined) ?? null} step={schema.type === "integer" ? 1 : null} onChange={(v) => onChange(Number.isNaN(v) ? undefined : v)} />;
  }
  if (schema.type === "array" || schema.type === "object") {
    return <TextArea {...common} description="用 JSON 格式填寫" value={(value as string | undefined) ?? ""} onChange={(v) => onChange(v === "" ? undefined : v)} rows={3} />;
  }
  return <TextInput label={label} isOptional={!required} value={(value as string | undefined) ?? ""} onChange={(v) => onChange(v === "" ? undefined : v)} />;
}

function toInput(values: Values, props: Record<string, JsonSchema>): Values {
  const out: Values = {};
  for (const [name, schema] of Object.entries(props)) {
    const v = values[name];
    if (v === undefined) continue;
    out[name] = (schema.type === "array" || schema.type === "object") && typeof v === "string" ? JSON.parse(v) : v;
  }
  return out;
}

function ActionCard({ a }: { a: ActionInfo }) {
  const props = a.input.properties ?? {};
  const required = new Set(a.input.required ?? []);
  const [values, setValues] = useState<Values>({});
  const [result, setResult] = useState<{ ok: boolean; value: unknown } | null>(null);

  async function run() {
    try {
      setResult({ ok: true, value: await callAction(a.name, toInput(values, props)) });
    } catch (e) {
      setResult({ ok: false, value: `失敗：${(e as Error).message}` });
    }
  }

  return (
    <Card>
      <Stack gap={4}>
        <Stack direction="horizontal" gap={2} wrap="wrap" align="center">
          <Heading level={3}>{a.title}</Heading>
          <Badge variant={a.kind === "write" ? "warning" : "neutral"} label={a.kind === "write" ? "會改資料" : "只讀"} />
          {a.who === "admin" && <Badge variant="error" label="管理者" />}
          <Text type="code" color="secondary">
            {a.name}
          </Text>
        </Stack>
        {Object.entries(props).map(([n, s]) => (
          <Field key={n} name={n} schema={s} required={required.has(n)} value={values[n]} onChange={(v) => setValues((old) => ({ ...old, [n]: v }))} />
        ))}
        <Stack direction="horizontal" gap={2}>
          <Button label="執行" variant="primary" clickAction={run} />
        </Stack>
        {result && <Json value={result.value} title={result.ok ? "回傳" : undefined} />}
      </Stack>
    </Card>
  );
}

export default function Tools() {
  const [state, setState] = useState<ViewState>("loading");
  const [list, setList] = useState<ActionInfo[]>([]);
  const [error, setError] = useState("");
  const [remembered, setRemembered] = useState(isAdminRemembered());
  useEffect(() => {
    listActions().then(
      (l) => (setList(l), setState(l.length ? "normal" : "empty")),
      (e: Error) => (setError(e.message), setState("error")),
    );
  }, []);
  return (
    <Page
      title={title}
      description="App 的每一個功能都在這裡，依登記自動產生表單。畫面還沒做好的功能，可以先在這裡試。"
      actions={remembered && <Button label="管理者登出" variant="ghost" onClick={() => (adminLogout(), setRemembered(false))} />}
    >
      <StateView state={state} error={error} empty={{ title: "還沒有登記任何功能", description: "在 src/actions/index.ts 登記之後就會出現在這裡。" }}>
        <Stack gap={4}>
          {list.map((a) => (
            <ActionCard key={a.name} a={a} />
          ))}
        </Stack>
      </StateView>
    </Page>
  );
}
