import { Card, Link, Page, StateView, Stack, Text } from "../ui/index.ts";
import { useAct } from "../kit.ts";

export const title = "我的 App";

export default function Home() {
  const hello = useAct("hello");
  return (
    <Page title={hello.data?.app ?? title} description={hello.state === "loading" ? "連線中…" : hello.state === "error" ? undefined : "正常運作中"}>
      <StateView state={hello.state} error={`連不上：${hello.error}`}>
        <Card>
          <Stack gap={2}>
            <Text as="p">App 已經跑起來了。接下來跟 agent 說你想做什麼 App，它會先訪問你。</Text>
            <Text color="secondary">
              所有功能的操作台：<Link href="/tools">/tools</Link>
            </Text>
          </Stack>
        </Card>
      </StateView>
    </Page>
  );
}
