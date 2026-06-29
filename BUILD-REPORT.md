# BUILD-REPORT — LicenseGuard v0.1.0

## 作ったもの

| ファイル | 役割 |
|---------|------|
| `src/mcp.js` | MCP server (stdio transport)。ツール2本: `check_license_compatibility` / `batch_check_licenses` |
| `src/cli.js` | CLIエントリポイント。`audit [dir]` / `check <pkg>` の2サブコマンド |
| `src/compat.js` | SPDXコンパチマトリクス (ハードコードJSON) + `.licenseguardrc` ローダー |
| `.licenseguardrc` | allowlist/denylist 設定テンプレート |
| `package.json` | `bin.license-guard` 登録済み → npx 実行可 |

## 動かし方

```bash
cd incubator/license-guard
npm install

# CLI: ローカルnode_modules監査
node src/cli.js audit .

# CLI: 単一パッケージ確認
node src/cli.js check express
node src/cli.js check mongoose

# MCP server起動 (Claude Desktopから接続)
node src/mcp.js

# npxで使う場合 (グローバルインストール後)
npx license-guard audit
npx license-guard check lodash
```

## CI組み込み例

```bash
# exit code 1 = BLOCKライセンス検出時
npx license-guard audit || exit 1
```

## 既知の制限

1. **SPDX式非対応** — `(MIT OR Apache-2.0)` のような複合式は先頭トークンだけを評価する。複合式フル解析には `spdx-expression-parse` が必要（v0では省略）。
2. **npm専用** — yarn.lock / pnpm のみのプロジェクトでも `node_modules` があれば動くが、ワークスペース構成は未検証。
3. **コンパチマトリクスはプロジェクトライセンス非依存** — `projectLicense` 引数はレスポンスに含めるのみ。「GPL同士はOK」などのクロス判定はv0でスコープ外。
4. **npm registry rate limit** — `batch_check_licenses` で大量パッケージを渡すと429を受ける可能性あり（retry未実装）。
5. **UNKNOWN扱い** — マトリクスにないSPDX IDは `UNKNOWN` として返す。CIでは手動レビューが必要。
