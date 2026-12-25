# Claude Ninja

**A samurai look for Claude Code**: a ninja that acts out what Claude is doing, shadow clones for its subagents, companions, an animated dashboard and a training dojo you can watch. Every part can be switched off.

Giao diện ninja cho Claude Code: ninja diễn lại đúng việc Claude đang làm, mỗi subagent là một phân thân, có thú đồng hành, dashboard chuyển động và một võ đường (Dojo) để ngồi xem. Phần nào không thích thì tắt, về lại Claude gốc.

![Màn hình chào](docs/screenshots/welcome.png)

## Có gì trong đó

| Phần | Mô tả |
| --- | --- |
| Ninja ở màn hình chào | Ninja lớn, cấp bậc theo số prompt bạn đã gửi, chuỗi ngày liên tiếp, lịch 14 ngày và một câu tục ngữ mỗi ngày |
| Ninja cạnh ô nhập | Viết cuộn giấy khi bạn gõ, rèn kiếm khi Claude nghĩ, diễn riêng cho từng loại công cụ (đọc, tìm, sửa, chạy lệnh…) |
| Phân thân | Mỗi subagent Claude gọi ra là một phân thân đứng cạnh |
| Thú đồng hành | Tối đa 3 con trong 7 con: đệ tử, cáo, shiba, mèo, cóc, cú, rồng |
| Dojo (`/dojo`) | Sảnh tập bằng pixel art, ô nhập prompt thu nhỏ, phòng chọn thú, trang phục, mùa, thành tích và cài đặt |
| Dashboard | Giới hạn 5 giờ, context, giới hạn tuần, model, việc đang làm, chi phí |
| Lặt vặt | Màu Samurai, hoa/đom đóm/lá/tuyết rơi theo mùa, chữ chờ theo phong cách võ đường, vạch đỏ ở prompt của bạn, tiêu đề cho khối code |

![Claude đang làm việc, hai phân thân đứng cạnh](docs/screenshots/working.png)

## Yêu cầu

- **Claude Code** bản mới, có hỗ trợ mod (đã thử với `2.1.358`; cũ hơn thì chạy `claude update`).
- **Node.js 22.15+** cho dashboard và lệnh `dojo`. Node cài từ kho Ubuntu/Debian cần thêm `sudo apt install node-typescript` để chạy `dojo`.
- Terminal hỗ trợ truecolor. **Nerd Font** để thấy icon trên dashboard.
- Hình ảnh trong sảnh tập Dojo cần terminal có **kitty graphics** (kitty, Ghostty). Terminal khác vẫn thấy ninja và thú vẽ bằng ký tự, còn sảnh tập được thay bằng các thẻ vẽ bằng ký tự.

Đã chạy thử trên Linux với kitty. Script cài cho Windows mới thử bằng PowerShell 7 trên Linux, chưa thử trên máy Windows hay macOS thật.

## Cài đặt

### Linux và macOS

```bash
git clone https://github.com/Punssama/Claude_Ninja.git
cd Claude_Ninja
./install.sh
```

### Windows (PowerShell)

```powershell
git clone https://github.com/Punssama/Claude_Ninja.git
cd Claude_Ninja
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

Mở terminal mới, chạy `claude`, rồi gõ `/dojo`.

Script làm bốn việc: chép mod vào `~/.claude/skills/flow`, chép theme và script dashboard vào `~/.claude`, sửa `theme` và `statusLine` trong `settings.json`, và thêm lệnh `dojo` cùng `claude --dojo` vào file cấu hình shell (bash, zsh hoặc PowerShell). File cũ được sao lưu trong `~/.claude/claude-ninja/backup`. Nếu bạn đã có status line riêng thì script giữ nguyên, không ghi đè.

| Linux, macOS | Windows | Ý nghĩa |
| --- | --- | --- |
| `--no-dashboard` | `-NoDashboard` | Không đụng tới status line |
| `--no-theme` | `-NoTheme` | Không đổi màu |
| `--no-shell` | `-NoShell` | Không thêm `dojo` và `claude --dojo` |
| `--uninstall` | `-Uninstall` | Gỡ, trả `settings.json` về như cũ |

**Cập nhật:** `git pull` rồi chạy lại script cài.

### Chỉ cài mod (không theme, dashboard, lệnh shell)

Gõ trong Claude Code:

```
/plugin install flow --marketplace Punssama/Claude_Ninja
```

Chọn **một** trong hai cách cài. Cài cả hai thì mod chạy hai lần.

## Lệnh

### Ở terminal

| Lệnh | Tác dụng |
| --- | --- |
| `claude` | Claude Code như thường, có giao diện ninja |
| `claude --dojo` | Mở Claude thẳng vào tab **Prompt** của Dojo. Kèm được các flag khác, ví dụ `claude --dojo --model opus` |
| `dojo` | Sảnh tập toàn màn hình ở một cửa sổ riêng, xem các cửa sổ Claude đang chạy. Chỉ đọc, không tác động gì tới chúng. Cần kitty hoặc Ghostty, không chạy trong tmux |

### Trong Claude Code

| Lệnh | Mở |
| --- | --- |
| `/dojo` | Tab bạn xem lần trước (Claude đang làm thì mở sảnh tập) |
| `/dojo dojo` | Sảnh tập |
| `/dojo prompt` | Ô nhập prompt cạnh sảnh tập |
| `/dojo companions` | Chọn thú đồng hành |
| `/dojo outfit` | Chọn trang phục |
| `/dojo season` | Chọn thứ rơi ngoài cửa sổ |
| `/dojo scrolls` | Cuộn thành tích |
| `/dojo settings` | Bật/tắt từng phần |

### Phím trong Dojo

| Phím | Tác dụng |
| --- | --- |
| `1` đến `7` | Chuyển tab (hoặc bấm chuột vào tên tab) |
| Mũi tên, `h` `j` `k` `l` | Di chuyển lựa chọn |
| `Enter`, `Space`, bấm chuột | Chọn hoặc bật/tắt |
| `t` | Đổi ánh sáng sảnh tập |
| `Esc` | Về lại Claude |

Ở tab Prompt, bàn phím dành cho ô nhập, nên đổi tab bằng chuột.

Lệnh `dojo` riêng: `q`/`Esc` thoát, `1`–`9` hoặc `Tab` xem cửa sổ khác, `0` tự theo cửa sổ đang làm, `t` đổi ánh sáng, bấm vào ai đó để chào.

![Sảnh tập: ninja và hai phân thân](docs/screenshots/dojo.png)

![Tab Prompt](docs/screenshots/prompt.png)

## Bật/tắt từng phần

`/dojo settings` (tab 7). Lựa chọn được nhớ cho mọi phiên.

![Tab Settings](docs/screenshots/settings.png)

| Công tắc | Tắt đi thì |
| --- | --- |
| **Everything** | Tắt hết một lần: còn lại Claude Code gốc. Bấm lần nữa để bật hết |
| Welcome ninja | Màn hình chào và mascot mặc định của Claude |
| Small ninja | Không còn gì cạnh ô nhập |
| Companions | Ninja đứng một mình |
| Talk | Ninja không nói |
| Toasts | Không thông báo lên cấp, thành tích |
| Weather | Không có hoa, tuyết rơi |
| Dashboard | Ẩn status line của bản này |
| Dashboard motion | Dashboard đứng yên |
| Spinner words | Chữ chờ mặc định của Claude |
| Example prompts | Gợi ý mặc định trong ô nhập |
| Prompt edge | Không có vạch đỏ |
| Code headers | Khối code như gốc |
| Samurai colors | Về theme `dark`. Bật lại thì mở `/theme`, chọn **Samurai** |

Lệnh `/dojo` luôn còn, để bạn bật lại.

## Thú đồng hành và trang phục

![Chọn thú đồng hành](docs/screenshots/companions.png)

![Chọn trang phục](docs/screenshots/outfits.png)

## Phát triển

```
flow/        mod (hooks, kiểu dữ liệu, test, và viewer của lệnh dojo)
extras/      script dashboard và theme
shell/       lệnh dojo và claude --dojo
scripts/     phần sửa settings.json dùng chung cho hai script cài
```

```bash
claude plugin validate flow
claude plugin test flow
```

Ảnh chụp trong README lấy từ một phiên demo với dữ liệu giả.

## Ghi nhận

Ý tưởng ngồi xem agent làm việc trong một căn phòng pixel art đến từ [pixtuoid](https://github.com/pixtuoid/pixtuoid).

Đây là dự án cá nhân, không liên kết với và không được Anthropic bảo trợ.

## Giấy phép

[MIT](LICENSE): bạn được dùng, sửa và chia sẻ lại miễn phí, chỉ cần giữ dòng bản quyền.
