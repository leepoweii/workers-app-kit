-- 已經部署過的 migration 不要改；要改資料表就新增下一個編號的檔案。
CREATE TABLE app_info (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT INTO app_info (key, value) VALUES ('name', '我的 App');
