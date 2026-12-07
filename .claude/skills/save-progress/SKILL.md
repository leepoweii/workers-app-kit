---
name: save-progress
description: 用 git 幫使用者存檔（commit）、看歷史、回到之前的版本、放上 GitHub。每完成一步（想法、畫面、一個情境、部署）都存一次。觸發：「存檔」「存一下」「回到剛剛」「改壞了」「放上 GitHub」「git」。
---

# 用 git 存檔

跟使用者說明時用「存檔點」比喻：git 像遊戲存檔，每存一次就多一個可以回去的點；GitHub 是把存檔放到雲端。

## 存檔

1. `git status` 看改了什麼。第一次用要先設定名字：`git config user.name` 沒有值就問使用者要用什麼名字和 Email（可以用 GitHub 給的 noreply 信箱）。
2. `git add -A` 然後 `git commit -m "<一句中文說明做了什麼>"`，格式：「完成<做了什麼>情境 S1、S2」。
3. 告訴使用者存了什麼，一句話就好。

不要存的：`.dev.vars`、密碼、金鑰（`.gitignore` 已經排除 `.dev.vars`）。

## 看歷史、回到之前

- 看存檔紀錄：`git log --oneline -10`，用白話翻譯給他看。
- 只是想看某個舊版本長怎樣：`git show <編號>:<檔案>`。
- **改壞了要回去**：先問清楚要回到哪一個存檔點。用 `git revert`（新增一個「撤銷」的存檔，舊紀錄都還在），不要用 `git reset --hard`（會丟掉資料）。

## 放上 GitHub

1. 確認有沒有 GitHub CLI：`gh --version`。
   - 有：`gh auth status`，沒登入就 `gh auth login`（選 GitHub.com → HTTPS → 用瀏覽器登入），請使用者照畫面操作。
   - 沒有：請使用者到 https://cli.github.com 下載安裝，裝好重開 Claude 再繼續。
2. 第一次：`gh repo create <名稱> --private --source . --push`。先問他要公開（public）還是私人（private），預設私人。
3. 之後每次存檔完：`git push`。
4. 給他 GitHub 上的網址，讓他看到自己的存檔都在雲端。

## 下載回來的專案（git clone）

如果他是從別人的 GitHub 下載這個範本，`git remote -v` 會指向原作者。放上自己的 GitHub 之前先 `git remote remove origin`，再走上面的「第一次」。
