# Claude Ninja

**A samurai look for Claude Code**: a ninja acts out what Claude is doing, and every open Claude window trains in one pixel art dojo.

Giao diện ninja cho [Claude Code](https://claude.com/claude-code). Nhìn ninja là biết Claude đang làm gì, và xem được mọi cửa sổ Claude đang mở ở cùng một chỗ. Phần nào không thích thì tắt được.

![Demo: ninja viết theo khi bạn gõ và diễn theo việc Claude làm, Dojo chung qua bốn mùa, kéo ninja ra cửa, /plist, /tell, rồi /dojo war: tướng và lính ra trận](docs/demo.webp)

[Xem trailer đầy đủ (MP4, 100 giây, có nhạc)](docs/demo.mp4)

**Mục lục:** [Cài đặt](#cài-đặt) · [Lưu ý trên Windows](#windows-lưu-ý-và-hạn-chế) · [Bắt đầu](#bắt-đầu) · [Cách dùng](#cách-dùng) · [Mọi lệnh](#mọi-lệnh) · [Bật, tắt từng phần](#bật-tắt-từng-phần) · [Gỡ cài đặt](#gỡ-cài-đặt)

## Cài đặt

**Cần có:** Claude Code 2.1.358 trở lên (cũ hơn thì chạy `claude update`) và Node.js 22.15 trở lên. Trên Windows cần thêm PowerShell 7: `winget install Microsoft.PowerShell`.

**Nên có:** terminal [kitty](https://sw.kovidgoyal.net/kitty/) hoặc [Ghostty](https://ghostty.org) (trên Windows thì Windows Terminal có sẵn là đủ) để thấy tranh pixel art của Dojo, và một [Nerd Font](https://www.nerdfonts.com) để thấy icon trên dashboard. Terminal khác vẫn chạy, nhưng Dojo được vẽ bằng ký tự.

Linux và macOS:

```bash
git clone https://github.com/Punssama/Claude_Ninja.git
cd Claude_Ninja
./install.sh
```

Windows (mở **PowerShell 7**):

```powershell
git clone https://github.com/Punssama/Claude_Ninja.git
cd Claude_Ninja
pwsh -ExecutionPolicy Bypass -File .\install.ps1
```

**Cập nhật:** chạy `git pull`, rồi chạy lại script cài.

Mới chạy thử trên Linux với kitty và Windows 11 với Windows Terminal. macOS chưa được thử, gặp lỗi thì bạn mở issue giúp nhé.

### Windows: lưu ý và hạn chế

| Phần | Trên Windows |
| --- | --- |
| Ninja, thú, trang phục, dashboard, màu | Có |
| `/dojo`, `/dojo dock`, `claude --dojo`, `dojo` | Có đủ tranh, trong Windows Terminal 1.22 trở lên |
| `/tell` | Có |
| `/plist` | Xem, dừng session, mở session chạy nền: có. Nhảy tới session đang có cửa sổ: chưa |
| Kéo ninja ra cửa để dừng | Có |
| `/dojo needs`, thông báo của Windows | Có. Bấm vào thông báo thì chưa tới được cửa sổ đó |
| `/dojo war` | Có, nếu giữ **One shared folder** (mặc định). Chưa dùng được mỗi lính một git worktree, và tướng chưa gọi thêm được tiến trình Claude khác |
| `/go` | Chỉ mở được session chạy nền |

- Dojo ghép cạnh là một ô riêng ở bên phải, trong cửa sổ Windows Terminal bạn dùng gần nhất. `/dojo close` cất nó đi.
- Cập nhật xong thì mở cửa sổ Claude mới: cửa sổ đang mở có thể vẫn chạy bản cũ.
- Khi `/dojo` mở toàn màn hình, một tiến trình PowerShell nhỏ chạy kèm để vẽ tranh (khoảng 80 MB RAM). Đóng Dojo thì nó tự tắt.
- Trong terminal khác hoặc Windows Terminal cũ, `/dojo` được vẽ bằng ký tự, còn lệnh `dojo` không chạy.
- Tranh bị lỗi thì đổi cỡ cửa sổ, hoặc đóng rồi mở lại Dojo.
- Chưa thử trên Windows 10.

Cách phần này hoạt động: [windows/README.md](windows/README.md).

<details>
<summary>Script cài làm gì, và cách chỉ cài một phần</summary>

Script chép giao diện vào `~/.claude/skills/flow`, đổi màu và status line trong `settings.json`, và thêm lệnh `dojo` cùng `claude --dojo` vào shell. File cũ được sao lưu trong `~/.claude/claude-ninja/backup`. Nếu bạn đã có status line riêng thì script giữ nguyên.

| Linux, macOS | Windows | Bỏ qua |
| --- | --- | --- |
| `--no-dashboard` | `-NoDashboard` | Status line |
| `--no-theme` | `-NoTheme` | Màu Samurai |
| `--no-shell` | `-NoShell` | Lệnh `dojo` và `claude --dojo` |

Chỉ muốn phần ninja và Dojo, không cần clone: gõ trong Claude Code

```
/plugin install flow --marketplace Punssama/Claude_Ninja
```

Chỉ chọn một trong hai cách, cài cả hai thì giao diện chạy hai lần. Trên Windows đừng dùng cách này: nó không có phần dành cho Windows.

Node cài từ kho Ubuntu/Debian cần thêm `sudo apt install node-typescript` thì lệnh `dojo` mới chạy.

</details>

## Bắt đầu

1. Mở terminal mới, chạy `claude`. Ninja chào bạn.
2. Giao việc cho Claude như bình thường. Ninja cạnh ô nhập diễn lại việc Claude đang làm, mỗi subagent là một phân thân đứng cạnh.
3. Gõ `/dojo` để vào Dojo. Nhấn `1` đến `7` để đổi phòng: thú đồng hành, trang phục, mùa, thành tích, sảnh tập, cài đặt, và ai đang cần bạn. `Esc` để về.

![Claude đang làm việc, hai phân thân đứng cạnh](docs/screenshots/working.png)

## Cách dùng

### Xem mọi cửa sổ Claude cùng lúc

Mỗi cửa sổ Claude đang mở là một ninja trong Dojo, có số và màu riêng. Có ba cách xem:

| Gõ | Dojo hiện ở |
| --- | --- |
| `/dojo` | Toàn màn hình, trong Claude |
| `/dojo dock`, hoặc mở bằng `claude --dojo` | Cạnh ô nhập, vừa xem vừa làm việc |
| `dojo` ở terminal | Một cửa sổ riêng (cần kitty, Ghostty hoặc Windows Terminal, không chạy trong tmux) |

![Dojo ghép cạnh ô prompt](docs/screenshots/prompt.png)

### Nhắn cho Claude ở cửa sổ khác

Gõ `/tell 2 chạy lại test giúp tôi` để nhắn cho cửa sổ số 2. Claude bên đó trả lời ngay tại cửa sổ của nó, và có thể nhắn lại cho cửa sổ này.

### Biết khi nào Claude cần bạn

Khi một cửa sổ chờ bạn trả lời hoặc vừa xong việc dài, bạn nhận được thông báo. Dashboard hiện `用 2` khi có hai cửa sổ đang chờ, và cứ 5 phút lại nhắc một lần nếu bạn chưa trả lời.

Mở nhiều cửa sổ cùng lúc? Claude Code còn tự gửi thông báo riêng, không ghi tên phiên, nên mỗi lần hỏi bạn thấy hai cái. Vào `/config`, mục Notifications, chọn tắt để chỉ còn thông báo có tên của Claude Ninja.

Gõ `/dojo needs` để thấy tất cả ở một chỗ và **trả lời luôn từ đó**, không cần chạy qua từng cửa sổ. Trong Dojo, đúng lính đang hỏi cũng có dấu `?` trên đầu. Ai chờ lâu nhất đứng đầu, mỗi việc hiện nguyên văn lệnh hoặc câu hỏi.

![Bốn cửa sổ đang chờ, và một thay đổi file sắp được cho phép](docs/screenshots/needs.png)

| Phím | Tác dụng |
| --- | --- |
| `↑` `↓` | Chọn việc |
| `a` rồi `y` | Cho phép |
| `d` rồi `y` | Từ chối |
| `Enter`, mũi tên, `Enter` | Chọn một đáp án của câu hỏi |
| `g` | Tới cửa sổ đó (hiện chỉ nhảy được trên Hyprland) |

- Nội dung dài thì phải đọc tới cuối mới cho phép được.
- Vẫn trả lời được ngay tại cửa sổ gốc, bên nào trả lời trước thì tính bên đó.
- Mỗi lần chỉ cho phép đúng một việc. Muốn "luôn cho phép" thì chọn ở cửa sổ gốc.
- Việc của subagent, lính trong war và session chạy nền cũng nằm trong danh sách.
- Kế hoạch (plan mode) và câu hỏi nhiều đáp án chỉ xem được ở đây, còn trả lời thì ở cửa sổ gốc.

### Dừng một session

- **Trong Dojo:** giữ chuột vào ninja, kéo ra cánh cửa ở tường sau rồi thả. Session dừng ngay, không hỏi lại. Cần terminal hiện được tranh Dojo.
- **Bằng danh sách:** gõ `/plist` để thấy mọi session trên máy, kể cả chạy nền. `Enter` để mở (session đang có cửa sổ thì chỉ nhảy tới được trên Hyprland), `k` hai lần để dừng.

Cuộc trò chuyện không mất, mở lại bằng `claude --resume`. Riêng cửa sổ bạn đang ngồi thì thoát bằng `/exit`.

![Danh sách session của /plist](docs/screenshots/plist.png)

### `/dojo war`: giao việc lớn cho cả đội

Claude làm **tướng**: chia việc cho **lính** (các subagent) làm cùng lúc, nhờ **Metsuke** soát lại, rồi báo cáo cho bạn.

1. Gõ `/dojo war` và chọn kế hoạch:

   | Kế hoạch | Hợp với |
   | --- | --- |
   | 忍 Shinobi | Việc nhẹ, ít tốn hạn mức |
   | 侍 Samurai | Đa số việc |
   | 鬼 Oni | Việc khó, chậm và tốn nhất |
   | Advanced | Tự chọn model và effort cho từng vai |

2. Nhấn `Enter` để xuất trận, rồi viết nhiệm vụ như một prompt bình thường.
3. Xong việc, tướng nghỉ và chờ. Prompt tiếp theo của bạn là nhiệm vụ tiếp theo.
4. Gõ `/dojo war off` khi không cần nữa. War chỉ tắt khi bạn bảo tắt.

Muốn đổi đội hình thì gõ lại `/dojo war` lúc tướng đang nghỉ.

![Dojo và dashboard khi có trận](docs/screenshots/war.png)

Trong lúc đó Dojo của cửa sổ này thành doanh trại riêng, chỉ có tướng và lính của trận. Bấm vào thanh tab để qua lại giữa các trận và Dojo chung.

![Chọn doanh trại của trận đang chạy, rồi Tab qua lại giữa nó và Dojo chung](docs/screenshots/war-tabs.gif)

## Mọi lệnh

| Trong Claude Code | Tác dụng |
| --- | --- |
| `/dojo` | Mở Dojo |
| `/dojo dock`, `/dojo close` | Ghép Dojo cạnh ô nhập, cất đi |
| `/dojo war`, `/dojo war off` | Bắt đầu hoặc sửa war, tắt war |
| `/dojo settings` | Bật, tắt từng phần |
| `/plist` | Xem, mở, dừng mọi session trên máy |
| `/tell <số> <lời nhắn>` | Nhắn cho cửa sổ khác. Gõ `/tell` để xem số |
| `/dojo needs` | Xem và trả lời mọi cửa sổ đang chờ bạn |
| `/go [số]` | Tới cửa sổ đang cần bạn, hoặc cửa sổ theo số |

| Ở terminal | Tác dụng |
| --- | --- |
| `claude --dojo` | Mở Claude với Dojo ghép cạnh |
| `dojo` | Xem Dojo ở một cửa sổ riêng |

<details>
<summary>Mở thẳng từng phòng, và các phím tắt</summary>

Mở thẳng một phòng: `/dojo dojo`, `yard`, `companions`, `outfit`, `season`, `scrolls`, `needs`.

| Phím trong Dojo | Tác dụng |
| --- | --- |
| `1` đến `7` | Đổi phòng |
| Mũi tên hoặc `h` `j` `k` `l`, rồi `Enter` | Chọn |
| `y` | Qua lại giữa sảnh và sân ngoài trời |
| `t` | Đổi ánh sáng |
| `d` | Sang dojo khác, khi đang có war |
| `Esc` | Về Claude |

| Phím của lệnh `dojo` | Tác dụng |
| --- | --- |
| `Tab` hoặc `d` | Sang dojo khác |
| `m` | Về màn hình chọn dojo |
| `y`, `t` | Ra sân, đổi ánh sáng |
| `q` hoặc `Esc` | Thoát |

| Phím trong bảng war | Tác dụng |
| --- | --- |
| Mũi tên | Chọn và đổi |
| `Enter` | Xuất trận, hoặc áp dụng thay đổi |
| `x` hai lần | Rút quân, tắt war |

</details>

## Bật, tắt từng phần

Gõ `/dojo settings`, chọn bằng mũi tên và `Enter`. **Everything** tắt hết một lần, còn lại đúng Claude Code gốc. Lệnh `/dojo` luôn còn để bạn bật lại.

<details>
<summary>Từng công tắc</summary>

| Công tắc | Phần nó bật, tắt |
| --- | --- |
| Welcome ninja | Ninja ở màn hình chào |
| Small ninja | Ninja cạnh ô nhập |
| Companions | Thú đồng hành |
| Hide to read | Ninja biến mất khi bạn cuộn lên đọc |
| Drag to stop | Kéo ninja ra cửa để dừng session |
| Call me | Thông báo khi session cần bạn |
| Needs you | `/dojo needs`, trả lời từ cửa sổ khác, và số việc đang chờ trên dashboard |
| Talk | Lời ninja nói |
| Toasts | Thông báo lên cấp, thành tích |
| Weather | Hoa, đom đóm, lá, tuyết rơi |
| Dashboard | Status line của bản này |
| Dashboard motion | Chuyển động của dashboard |
| Spinner words | Chữ chờ theo phong cách võ đường |
| Example prompts | Gợi ý trong ô nhập |
| Prompt edge | Vạch đỏ ở prompt của bạn |
| Code headers | Tiêu đề khối code |
| War look | Doanh trại và dashboard đỏ khi có war |
| Samurai colors | Màu Samurai. Bật lại thì mở `/theme`, chọn **Samurai** |

</details>

## Thêm ảnh

<details>
<summary>Màn hình chào, Dojo, sân mùa tuyết, thú đồng hành, trang phục</summary>

![Màn hình chào](docs/screenshots/welcome.png)

![Sảnh tập: ba cửa sổ Claude và các phân thân](docs/screenshots/dojo.png)

![Sân ngoài trời mùa tuyết](docs/screenshots/yard.png)

![Kéo ninja ra cửa để dừng session](docs/screenshots/drag.png)

![Chọn thú đồng hành](docs/screenshots/companions.png)

![Chọn trang phục](docs/screenshots/outfits.png)

![Phòng cài đặt](docs/screenshots/settings.png)

</details>

## Gỡ cài đặt

Chạy trong thư mục đã clone:

```bash
./uninstall.sh
```

Windows (PowerShell 7): `pwsh -ExecutionPolicy Bypass -File .\uninstall.ps1`

Script trả `settings.json` và file cấu hình shell về như trước khi cài. Cài bằng `/plugin install` thì gỡ bằng `/plugin uninstall flow`.

Cấp bậc, thành tích và lựa chọn của bạn vẫn còn, để cài lại là có ngay. Muốn xóa sạch thì xóa thêm thư mục `~/.claude/claude-ninja` (bản sao lưu) và các file `~/.claude/plugins/store/flow_*.json`.

## Cho người muốn sửa code

Đọc [PROJECT_BRIEF.md](PROJECT_BRIEF.md) trước. Kiểm tra bằng:

```bash
claude plugin validate flow
claude plugin test flow
node windows/port.mjs check   # phần Windows còn khớp không
```

## Ghi nhận và giấy phép

Ý tưởng ngồi xem agent làm việc trong phòng pixel art đến từ [pixtuoid](https://github.com/pixtuoid/pixtuoid). Trailer dựng từ bộ vẽ của mod, ảnh chụp từ phiên demo, dữ liệu đều là giả. Đây là dự án cá nhân, không liên kết với Anthropic.

Giấy phép [MIT](LICENSE): dùng, sửa và chia sẻ miễn phí, chỉ cần giữ dòng bản quyền.
