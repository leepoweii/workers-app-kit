import { Badge, Banner, Card, Collapsible, Heading, Json, MetadataList, MetadataListItem, Page, Stack, Text } from "../ui/index.ts";
import type { Summary } from "../../../scripts/evidence-lib.ts";
import { STATUS } from "./status.ts";

export type EvidenceData = { summary: Summary };

export function Evidence({ summary: s }: EvidenceData) {
  const notPassed = s.scenarios.filter((x) => x.status !== "passed").length;
  return (
    <Page
      title="證據頁"
      description={s.at}
    >
      {s.ok ? (
        <Banner status="success" title={`全部通過：${s.scenarios.length} 個情境、${s.testsRun} 個測試。`} />
      ) : (
        <Banner status="error" title={`沒有全過：${notPassed} 個情境未通過，${s.testsFailed} 個測試失敗。`} />
      )}
      {s.scenarios.map((sc) => (
        <Card key={sc.id}>
          <Stack gap={4}>
            <Stack direction="horizontal" gap={2} wrap="wrap" align="center">
              <Heading level={3}>
                {sc.id} {sc.title}
              </Heading>
              <Badge variant={STATUS[sc.status].variant} label={STATUS[sc.status].label} />
            </Stack>
            <MetadataList>
              <MetadataListItem label="前提">{sc.given}</MetadataListItem>
              <MetadataListItem label="動作">{sc.when}</MetadataListItem>
              <MetadataListItem label="結果">{sc.then}</MetadataListItem>
            </MetadataList>
            {sc.tests.length ? (
              sc.tests.map((t) => (
                <Stack key={t.name} gap={2}>
                  <Stack direction="horizontal" gap={2} wrap="wrap" align="center">
                    <Badge variant={t.ok ? "success" : "error"} label={t.ok ? "通過" : "失敗"} />
                    <Text>
                      測試：<Text type="code">{t.name}</Text>
                    </Text>
                  </Stack>
                  {t.failure && <Json value={t.failure} />}
                  {t.calls.length ? (
                    <Collapsible defaultIsOpen={false} trigger={<Text color="secondary">呼叫了 {t.calls.length} 次功能</Text>}>
                      <Stack gap={2}>
                        {t.calls.map((c, i) => (
                          <Json key={i} title={`${c.action}　狀態 ${c.status}`} value={{ 輸入: c.input, 回應: c.body }} />
                        ))}
                      </Stack>
                    </Collapsible>
                  ) : (
                    <Text color="secondary">這個測試沒有經過 test/helpers/kit-test.ts，所以沒有功能呼叫紀錄。</Text>
                  )}
                </Stack>
              ))
            ) : (
              <Text color="secondary">沒有找到名稱以「{sc.id} 」開頭的測試。</Text>
            )}
          </Stack>
        </Card>
      ))}
    </Page>
  );
}
