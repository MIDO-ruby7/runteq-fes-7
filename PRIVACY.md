# 個人情報の扱い

第7回RUNTEQ祭の応募・投票サイトが、データベースに何を残すかのメモです。

## ログインは RUNTEQ 関係者に限る

GitHubログインそのものには、学校の在籍チェックはありませんでした。今は次のどれかを満たすアカウントだけが入れます。

- `ALLOWED_GITHUB_ORG` の GitHub 組織の、状態が active のメンバー。`ALLOWED_GITHUB_TEAM` を足すと、そのチームだけに絞ります。確認には OAuth の `read:org` を使い、アクセストークンはセッションにもデータベースにも保存しません。
- 運営が追加した許可リスト（`login_allowlist` の GitHub 数値ID、または `ALLOWED_GITHUB_IDS`）。追加するときだけユーザー名を GitHub の公開APIで数値IDに変え、保存するのは数値IDだけです。組織を離れた卒業生はこちらです。
- 本番で組織も許可リストも空のときは、誰も入れません。開発中で両方空のときだけ、動作確認のため GitHub ログインを開けます。

組織チェックは、組織に残っている人には楽です。卒業して組織を出た人は落ちるので、許可リストが必要です。`read:org` はプロフィールより広い権限ですが、トークンを捨てることで保存はしません。チームまで絞ると、組織の全員は入れなくなります。

## テーブルと、個人情報かどうか

個人情報は、その人を指せるもの（アカウント、名前、連絡先、誰が投票・コメントしたか）です。

### users（アカウント）

| 列 | 内容 | 個人情報 |
| --- | --- | --- |
| id | このアプリ内のID | はい（他の表と結びつく） |
| github_id | GitHubの数値IDだけ | はい |
| role | `user` か `admin` | いいえ |
| created_at | 作った時刻 | いいえ |

ユーザー名、表示名、メール、アイコンURL、OAuthトークンは保存しません。画面のアイコンは `https://avatars.githubusercontent.com/u/{github_id}` をその場で使います。ユーザー名は GitHub の公開APIで引き、数分だけメモリに置きます。データベースには書きません。引けないときは「参加者」と出します。セッションクッキーは内部IDと GitHub 数値IDだけで、名前は入りません。

### entries（応募）

| 列 | 内容 | 個人情報 |
| --- | --- | --- |
| id, owner_id | 作品IDと、出した人の users.id | owner_id ははい |
| name, description, app_url, tech_stack, category | 作品の内容 | いいえ（作品名に本名を入れた場合ははい） |
| repo_url, repo_public, repo_none | リポジトリ | URLにユーザー名が含まれることがある |
| image_url, highlights, clip_path, clip_mime | サムネイル、説明、作者クリップ | 映像に顔や名前が映ればはい |
| entry_type, team_name | 個人かチームか、チーム名 | チーム名はグループの呼び名 |
| display_name | 応募者が自分で書く表示名。ニックネームでよい | はい。一覧と紹介動画に出る |
| icon_path, icon_source | アップロードした正方形のアイコン、または GitHub のアイコンを使う指定 | アイコンは公開する。GitHubの数値IDそのものは users にだけある |
| name_reading, app_reading | 表示名とアプリ名の読みがな。紹介動画の読み上げに使う | 公開する |
| cohort | 以前の期の欄。新規は空。期は entry_contacts に入れる | ここに新しい値は書かない |
| x_url, times_url, member_times, show_times | X と Times の連絡先 | はい。すべて任意 |
| team_github_logins | 投票から外す GitHub ユーザー名 | はい |
| organizer_note | 運営だけが見るメモ | 書いた内容による |
| acknowledged, hidden, verified | 確認と公開のフラグ | いいえ |
| created_at, updated_at | 時刻 | いいえ |

### entry_contacts（運営だけが見る連絡先）

応募の公開情報とは別の表です。公開の一覧APIと作品APIは、この表を読みません。

| 列 | 内容 | 個人情報 |
| --- | --- | --- |
| entry_id | どの応募か | はい（応募と結びつく） |
| real_name | お名前。任意 | はい |
| email | メールアドレス。Mattermost IDとどちらか必須 | はい |
| mattermost_id | Mattermost ID。メールとどちらか必須 | はい |
| cohort | RUNTEQ期。任意 | 期だけなら弱いが、人と結びつくので、はい |
| consented_at | 公開と連絡先の確認にチェックした時刻 | いいえ |

連絡先は運営からの連絡にだけ使います。2027年1月31日を過ぎたあとは消します。消す時刻は `CONTACT_DELETE_AT`（2027-02-01 00:00 日本時間）です。Worker の cron が毎日 0:00（日本時間）に、その時刻を過ぎていればこの表を空にします。運営画面の「連絡先を今すぐ削除」でも消せます。

応募者が自分のデータを消したときも、その応募の連絡先は消します。

### votes（投票）

| 列 | 内容 | 個人情報 |
| --- | --- | --- |
| id | 票のID | いいえ |
| user_id | 誰が入れたか | はい |
| entry_id | どの作品か | 作品と人を結ぶので、組み合わせははい |
| created_at | 時刻 | いいえ |

票の数は公開しません。運営のCSVには投票者の GitHub ユーザー名が出ます。

### comments（コメント）

| 列 | 内容 | 個人情報 |
| --- | --- | --- |
| id, entry_id | コメントと作品 | いいえ |
| user_id | 書いた人 | はい |
| body | 本文 | 名前や連絡先を書くと、はい |
| parent_id | 返信先。一段まで | いいえ |
| hidden | 非表示フラグ | いいえ |
| created_at | 時刻 | いいえ |

作品ページのコメントとライブは、その場で引いた GitHub ユーザー名か「参加者」を出します。メールアドレスは出しません。非表示にしたコメントと、その返信は公開しません。

### reactions（スタンプ）

| 列 | 内容 | 個人情報 |
| --- | --- | --- |
| id, target_type, target_id, stamp | どこにどのスタンプか | いいえ |
| user_id | 押した人 | はい |
| created_at | 時刻 | いいえ |

### answers（投票フォームの回答）

| 列 | 内容 | 個人情報 |
| --- | --- | --- |
| id, question_id, entry_id, star_value | 質問と点数 | いいえ |
| user_id | 答えた人 | はい |
| text_value | 自由記述 | 書いた内容による |
| created_at | 時刻 | いいえ |

### login_allowlist（ログイン許可）

| 列 | 内容 | 個人情報 |
| --- | --- | --- |
| github_id | 許可する GitHub の数値ID | はい |
| note | 運営の短いメモ | 名前を書くと、はい |
| created_at | 時刻 | いいえ |

### settings / vote_questions / video_jobs

期間の設定、投票の質問、紹介動画の状態です。アカウントの列はありません。個人情報は原則入りません。

IPアドレスとユーザーエージェントは、どの表にも保存しません。

## 自分で消す、運営がまとめて消す

ログイン中の人は、マイページの「自分のデータを削除する」から消せます。API は `POST /api/me/delete` です。消えるのはアカウント、投票、コメント、スタンプ、回答、応募に書いた名前と連絡先です。作品の名前、説明、URLは残し、出した人は「削除済み」に付け替えます。

祭が終わったあと、運営は `POST /api/admin/purge` で、運営以外のアカウントと同じ個人情報をまとめて消せます。期間が「終了」のときだけ動きます。運営アカウントは残します。

Hono 側の同じ操作は `DELETE /me` と、ログイン完了前の `POST /auth/github/complete`（組織・許可リストを満たさないと 403）です。
