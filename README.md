# レンタル因子貼り付け

U-tools のスキル一覧を、[ウマ娘DB](https://uma.pure-db.com/) の **高度フレンド検索** の因子欄へまとめて入れる Tampermonkey スクリプトです。

- リポジトリ: https://github.com/Tsuyuchan-jp/umamusume-rental-factor-fill
- スクリプト（インストール用）: https://github.com/Tsuyuchan-jp/umamusume-rental-factor-fill/raw/master/umamusume-rental-factor-fill.user.js

検索ボタンは押しません。入力のあと、OR 切替・個数指定・検索は人がやります。

非公式・非商用です。ウマ娘DB およびゲームの権利は各権利者に帰属します。

## 入れる

1. ブラウザに [Tampermonkey](https://www.tampermonkey.net/) を入れる（Chrome / Edge / Firefox。Violentmonkey でも可）
2. 上の **スクリプト（インストール用）** のリンクを開く。Tampermonkey がインストール確認を出せばそれを押す
3. 出ない場合は、[スクリプト本体](https://github.com/Tsuyuchan-jp/umamusume-rental-factor-fill/blob/master/umamusume-rental-factor-fill.user.js) の中身をコピーし、Tampermonkey のダッシュボード → 新規スクリプトに貼って保存する

## 使う

1. [ウマ娘DB](https://uma.pure-db.com/) にログインする
2. **高度フレンド検索** を開く（通常のフレンド検索では動きません）
3. 因子欄が空の状態にする（v1 は空の因子から 1 グループに足していく）
4. 右上の「レンタル因子貼り付け」に、U-tools からコピーしたテキストを貼る
5. 「実行」を押す。星は 1★、範囲は全体、トグルは ON のまま
6. 入り終わったら、そのグループを **OR** にし、個数を指定して、**人が検索を押す**

初めて使うときは「最初の1件だけ入れる」にチェックを付けて、1 件だけ通るか確認すると安全です。実運用は 20〜25 件程度を想定しています。

貼り付けは次のどれでも構いません（1回の貼り付けにつき1形式）。

- U-tools のまま（スキル名と数値が交互の行）
- スキル名だけの改行リスト
- スキル名のカンマ /、区切り

## しないこと

- 検索ボタンを自動で押す、連打する
- OR 切替や個数指定を自動でやる
- ウマ娘DB の API を直接叩く
- 通常フレンド検索への入力

高度フレンド検索はサイト側が β・高負荷として案内しています。入力はブラウザ上の操作代行だけです。サイトが非公開になったら、このスクリプトも使えません。

候補に無い名前はスキップして、パネルのログに残します。実行中は「中断」で止められます。

## 更新

同じスクリプトの新しい中身を、Tampermonkey の該当スクリプトに貼り直して保存してください。`@version` が上がっていれば更新です。インストール用リンクを開き直しても更新できることがあります。

開発者向け: `npm test` のあと `npm run build` で `umamusume-rental-factor-fill.user.js` を作り直します。設計の正本は [PROJECT.md](PROJECT.md) です。

## フィードバック

不具合や要望は、製作者の [note](https://note.com/limber_alpaca292) や [X（DM）](https://x.com/tsuyurasu) からどうぞ。
