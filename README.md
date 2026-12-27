# Claude Ninja

**A samurai look for Claude Code**: a ninja that acts out what Claude is doing, shadow clones for its subagents, companions, an animated dashboard, and one training dojo where every open Claude Code window trains together. Every part can be switched off.

Giao diện ninja cho Claude Code: ninja diễn lại đúng việc Claude đang làm, mỗi subagent là một phân thân, có thú đồng hành, dashboard chuyển động và một Dojo chung, nơi mọi cửa sổ Claude đang mở cùng tập để bạn ngồi xem. Phần nào không thích thì tắt, về lại Claude gốc.

![Demo: ninja viết theo khi bạn gõ và diễn theo việc Claude làm, Dojo chung qua bốn mùa, kéo ninja ra cửa, /plist, /tell, rồi /dojo war: tướng và lính ra trận](docs/demo.webp)

Trích từ trailer, dựng bằng chính bộ vẽ của mod với dữ liệu giả. Bản đầy đủ 100 giây, có nhạc, nét hơn và tua được: [MP4](docs/demo.mp4).

## Có gì trong đó

| Phần | Mô tả |
| --- | --- |
| Ninja ở màn hình chào | Ninja lớn, cấp bậc theo số prompt bạn đã gửi, chuỗi ngày liên tiếp, lịch 14 ngày và một câu tục ngữ mỗi ngày |
| Ninja cạnh ô nhập | Viết cuộn giấy khi bạn gõ, rèn kiếm khi Claude nghĩ, diễn riêng cho từng loại công cụ (đọc, tìm, sửa, chạy lệnh…) |
| Phân thân | Mỗi subagent Claude gọi ra là một phân thân đứng cạnh |
| Thú đồng hành | Tối đa 3 con trong 7 con: đệ tử, cáo, shiba, mèo, cóc, cú, rồng |
| Dojo (`/dojo`) | Một sảnh tập pixel art và sân ngoài trời theo mùa cho mọi cửa sổ Claude đang mở, phòng chọn thú, trang phục, mùa, thành tích và cài đặt |
| Quản lý session | `/plist` liệt kê mọi session Claude Code trên máy để mở hoặc dừng; kéo ninja ra cửa Dojo cũng dừng được |
| War (`/dojo war`) | Claude làm tướng, chia việc cho các subagent làm lính, một Metsuke soát lại rồi tướng báo cáo. Trong lúc đó Dojo thành doanh trại và dashboard đổi sang màu trận |
| Gọi bạn | Session nào cần bạn trả lời, hoặc vừa xong việc dài, thì gửi thông báo; bấm vào hoặc gõ `/go` là tới đúng cửa sổ (mới làm được trên Hyprland) |
| Dashboard | Giới hạn 5 giờ, context, giới hạn tuần, model, việc đang làm, chi phí |
| Lặt vặt | Màu Samurai, hoa/đom đóm/lá/tuyết rơi theo mùa, chữ chờ theo phong cách võ đường, vạch đỏ ở prompt của bạn, tiêu đề cho khối code |

![Màn hình chào](docs/screenshots/welcome.png)

![Claude đang làm việc, hai phân thân đứng cạnh](docs/screenshots/working.png)

Khi bạn cuộn lên đọc lại, ninja và thú niệm chú biến mất để khỏi che chữ. Về cuối chat hoặc gõ tiếp thì chúng hiện ra.

## Yêu cầu

- **Claude Code** bản mới, có hỗ trợ mod (đã thử với `2.1.358`; cũ hơn thì chạy `claude update`).
- **Node.js 22.15+** cho dashboard và lệnh `dojo`. Node cài từ kho Ubuntu/Debian cần thêm `sudo apt install node-typescript` để chạy `dojo`.
- Terminal hỗ trợ truecolor. **Nerd Font** để thấy icon trên dashboard.
- Hình ảnh trong sảnh tập Dojo cần terminal có **kitty graphics** (kitty, Ghostty), hoặc **Windows Terminal 1.22 trở lên** trên Windows. Terminal khác vẫn thấy ninja và thú vẽ bằng ký tự, còn sảnh tập được thay bằng các thẻ vẽ bằng ký tự.

- Trên Windows: **PowerShell 7 trở lên** (`pwsh`). Windows PowerShell 5.1 có sẵn trong máy không được hỗ trợ.

Đã chạy thử trên Linux với kitty, và trên Windows 11 với Windows Terminal. Chưa thử trên macOS.

## Cài đặt

### Linux và macOS

```bash
git clone https://github.com/Punssama/Claude_Ninja.git
cd Claude_Ninja
./install.sh
```

### Windows (PowerShell 7)

Chưa có PowerShell 7 thì cài bằng `winget install Microsoft.PowerShell`, rồi mở **PowerShell 7** và chạy:

```powershell
git clone https://github.com/Punssama/Claude_Ninja.git
cd Claude_Ninja
pwsh -ExecutionPolicy Bypass -File .\install.ps1
```

Trước khi cài, bạn nên đọc [lưu ý và hạn chế trên Windows](#windows-lưu-ý-và-hạn-chế).

Mở terminal mới, chạy `claude`, rồi gõ `/dojo`.

Script làm bốn việc: chép mod vào `~/.claude/skills/flow`, chép theme và script dashboard vào `~/.claude`, sửa `theme` và `statusLine` trong `settings.json`, và thêm lệnh `dojo` cùng `claude --dojo` vào file cấu hình shell (bash, zsh hoặc PowerShell). File cũ được sao lưu trong `~/.claude/claude-ninja/backup`. Nếu bạn đã có status line riêng thì script giữ nguyên, không ghi đè.

| Linux, macOS | Windows | Ý nghĩa |
| --- | --- | --- |
| `--no-dashboard` | `-NoDashboard` | Không đụng tới status line |
| `--no-theme` | `-NoTheme` | Không đổi màu |
| `--no-shell` | `-NoShell` | Không thêm `dojo` và `claude --dojo` |
| `--uninstall` | `-Uninstall` | Gỡ, trả `settings.json` về như cũ |

**Cập nhật:** `git pull` rồi chạy lại script cài.

### Gỡ cài đặt

Chạy trong thư mục đã clone (đã xóa thì clone lại).

Linux và macOS:

```bash
./uninstall.sh
```

Windows (PowerShell 7):

```powershell
pwsh -ExecutionPolicy Bypass -File .\uninstall.ps1
```

Script gỡ mod, trả `theme` và `statusLine` trong `settings.json` về như trước khi cài, và bỏ lệnh `dojo` cùng `claude --dojo` khỏi file cấu hình shell. Những gì bị gỡ được cất trong `~/.claude/claude-ninja/backup`.

Cấp bậc, thành tích và lựa chọn của bạn vẫn còn, để cài lại là có ngay. Muốn xóa sạch thì xóa thêm:

- Thư mục `~/.claude/claude-ninja` (bản sao lưu).
- Các file `~/.claude/plugins/store/flow_*.json` (cấp bậc, thành tích, lựa chọn).

Nếu bạn cài bằng `/plugin install` thì gỡ bằng `/plugin uninstall flow` trong Claude Code.

### Chỉ cài mod (không theme, dashboard, lệnh shell)

Gõ trong Claude Code:

```
/plugin install flow --marketplace Punssama/Claude_Ninja
```

Chọn **một** trong hai cách cài. Cài cả hai thì mod chạy hai lần.

Trên Windows đừng dùng cách này: nó cài bản gốc, không có phần dành cho Windows.

### Windows: lưu ý và hạn chế

Phần dành cho Windows nằm riêng trong [`windows/`](windows/README.md), `install.ps1` tự ghép vào khi cài. Đã thử với Windows 11, Windows Terminal 1.25, PowerShell 7.5 và Claude Code 2.1.358.

| Phần | Trên Windows |
| --- | --- |
| Ninja, thú, trang phục, dashboard, màu | Có |
| `/dojo`, `/dojo dock`, `claude --dojo`, `dojo` | Có, đủ tranh như trên Linux, trong Windows Terminal 1.22 trở lên |
| `/plist` | Xem, dừng session và cột RAM: có. Nhảy tới session đang có cửa sổ: chưa |
| Kéo ninja ra cửa để dừng | Có. Mình mới thử nhấc lên và thả xuống, còn dừng session thì đã thử qua `/plist` |
| `/tell` | Có |
| `/dojo war` | Có, nếu giữ **One shared folder** (mặc định). Đã chạy một trận thật với ba lính cùng lúc |
| Bấm vào thông báo, `/go` | Chưa đưa bạn tới cửa sổ được |

**Lưu ý**

- Không cần cài thêm terminal nào. Windows 11 có sẵn Windows Terminal; bấm mũi tên cạnh tab rồi chọn **About** để xem phiên bản.
- `/dojo dock` và `claude --dojo` chia đôi cửa sổ Windows Terminal: Claude bên trái, Dojo ở ô riêng bên phải. `/dojo close` cất ô đó đi, thoát Claude thì nó cũng tự đóng. Bấm chuột vào ô nào thì gõ phím ở ô đó.
- Khi `/dojo` mở toàn màn hình, một tiến trình PowerShell nhỏ chạy kèm để vẽ tranh, tốn khoảng 80 MB RAM và vài phần trăm một nhân CPU. Nó tự tắt sau khi bạn đóng Dojo.
- Cài từ bản cũ hơn thì chỉ cần chạy lại script. Nó cũng dọn phần đã thêm vào profile của PowerShell 5.1, nếu có.

**Hạn chế**

- Trong cửa sổ console kiểu cũ, Windows Terminal trước 1.22, hoặc máy không cho PowerShell chạy mã, `/dojo` được vẽ bằng ký tự và mờ hơn tranh. Lệnh `dojo` thì cần terminal hiện được ảnh.
- `/dojo war`: chưa dùng được mỗi lính một git worktree, và tướng chưa gọi thêm được tiến trình Claude khác.
- Tranh trong Claude dựa vào cách Claude Code 2.1.358 vẽ màn hình, nên một bản Claude Code mới có thể làm hỏng. Hình bị lỗi thì đổi cỡ cửa sổ, hoặc đóng rồi mở lại Dojo.
- Ô Dojo mở trong cửa sổ Windows Terminal bạn dùng gần nhất. Chuyển sang cửa sổ khác ngay lúc `claude --dojo` đang khởi động thì ô có thể mở ở cửa sổ đó: gõ `/dojo close` rồi `/dojo dock` để mở lại.
- Chưa thử trên Windows 10.

## Lệnh

### Ở terminal

| Lệnh | Tác dụng |
| --- | --- |
| `claude` | Claude Code như thường, có giao diện ninja |
| `claude --dojo` | Mở Claude với Dojo ghép cạnh ô prompt. Kèm được các flag khác, ví dụ `claude --dojo --model opus` |
| `dojo` | Sảnh tập toàn màn hình ở một cửa sổ riêng, gom mọi cửa sổ Claude đang chạy. Có trận war đang chạy thì hỏi bạn muốn xem dojo nào trước. Chỉ để xem, trừ khi bạn kéo một ninja ra cửa để dừng nó. Cần kitty, Ghostty hoặc Windows Terminal, không chạy trong tmux |

### Trong Claude Code

| Lệnh | Mở |
| --- | --- |
| `/dojo` | Tab bạn xem lần trước (Claude đang làm thì mở sảnh tập) |
| `/dojo dojo` | Sảnh tập |
| `/dojo yard` | Ra thẳng sân ngoài trời |
| `/dojo dock` | Ghép sảnh tập cạnh ô prompt (giống `claude --dojo`) |
| `/dojo close` | Cất Dojo đi |
| `/dojo companions` | Chọn thú đồng hành |
| `/dojo outfit` | Chọn trang phục |
| `/dojo season` | Chọn thứ rơi ngoài cửa sổ |
| `/dojo scrolls` | Cuộn thành tích |
| `/dojo settings` | Bật/tắt từng phần |
| `/dojo war [nhiệm vụ]` | Mở bảng xuất trận. Đang có trận mà tướng nghỉ thì mở để sửa hoặc rút quân |
| `/dojo war off` | Tắt trận |
| `/plist` | Mọi session Claude Code đang chạy trên máy |
| `/go [số]` | Tới cửa sổ đang cần bạn, hoặc cửa sổ theo số |
| `/tell 2 <lời nhắn>` | Gửi lời nhắn cho Claude ở cửa sổ số 2. Gõ `/tell` không kèm gì để xem danh sách cửa sổ |

### Phím trong Dojo

| Phím | Tác dụng |
| --- | --- |
| `1` đến `6` | Chuyển tab (hoặc bấm chuột vào tên tab) |
| Mũi tên, `h` `j` `k` `l` | Di chuyển lựa chọn |
| `Enter`, `Space`, bấm chuột | Chọn hoặc bật/tắt |
| `t` | Đổi ánh sáng sảnh tập |
| `y` | Qua lại giữa sảnh và sân (hoặc bấm biển chỉ đường trong tranh) |
| Giữ chuột, kéo ninja ra cửa | Dừng session đó |
| `Esc` | Về lại Claude |

Khi có nhiều dojo (xem [`/dojo war`](#dojo-war-claude-làm-tướng)): `d` sang dojo kế tiếp, hoặc bấm vào tab của nó.

Lệnh `dojo` riêng: `q`/`Esc` thoát, `Tab` hoặc `d` sang dojo kế tiếp, `m` về màn hình chọn, `t` đổi ánh sáng, `y` ra sân, bấm vào ai đó để chào, kéo ra cửa để dừng.

## Một Dojo cho mọi cửa sổ

Mỗi cửa sổ Claude Code đang mở có một ninja trong cùng một sảnh, kèm **số** và **màu** riêng. Subagent (phân thân) mà nó gọi ra mặc cùng màu và mang cùng số, có thêm dấu `›`, nên nhìn là biết của ai.

![Sảnh tập: ba cửa sổ Claude và các phân thân](docs/screenshots/dojo.png)

Cửa sổ to hay nhỏ, toàn màn hình hay ghép cạnh ô prompt, đều là cùng một căn phòng: chỉ tranh phóng to hay thu nhỏ. Khung nào cao hơn căn phòng (như khung bên phải của `claude --dojo`) thì sàn kéo dài xuống cho kín, đồ đạc vẫn vậy. Cửa sổ quá nhỏ (dưới khoảng 500×260 điểm ảnh) thì dùng một phòng gọn hơn.

## Sân ngoài trời

Khi sảnh đã đông (khoảng 12 người), subagent mới ra tập ở sân sau, nên đứng không chen nhau. Ninja chính của mỗi cửa sổ luôn ở trong nhà. Sân đông nữa thì mở thêm sân.

Biển gỗ ở góc phải đưa bạn qua lại, và cho biết ngoài đó đang có bao nhiêu người. Cũng có thể bấm `y` hoặc gõ `/dojo yard`.

Sân đổi theo mùa và giờ thật: hoa anh đào, đom đóm, lá phong, hoặc tuyết với ao đóng băng và người tuyết. Đèn đá và đống lửa sáng khi trời tối.

![Sân ngoài trời mùa tuyết](docs/screenshots/yard.png)

## `claude --dojo`: ra lệnh cho các cửa sổ

Dojo nằm cạnh ô prompt thật của Claude Code (cửa sổ rộng từ 110 cột thì nằm bên phải, hẹp hơn thì nằm ngay trên), nên menu `/`, `@file` và lịch sử dùng như bình thường. Trên Windows Terminal, Dojo là một ô riêng ở bên phải cửa sổ.

![Dojo ghép cạnh ô prompt](docs/screenshots/prompt.png)

- Gõ bình thường là hỏi Claude ở cửa sổ này.
- `/tell 2 chạy lại test giúp tôi` gửi lời nhắn sang cửa sổ số 2. Bấm vào ninja của cửa sổ đó thì `/tell 2 ` được điền sẵn.
- Claude bên kia nhận nó như tin nhắn từ một phiên khác (`Message from @…`), làm trong phạm vi quyền của chính nó. Câu trả lời và các hộp xin quyền nằm ở cửa sổ đó.
- `/tell` chỉ chuyển lời nhắn, không chạy được lệnh `/…` ở cửa sổ khác.

## Dừng một session: kéo ninja ra cửa

Tắt giao diện đi (ví dụ với một session trong `claude agents`) thì tiến trình vẫn chạy nền, và ninja của nó vẫn ngồi nghỉ trong sảnh. Muốn dừng hẳn, giữ chuột vào ninja đó, kéo tới cánh cửa trượt ở tường sau rồi thả.

![Kéo ninja ra cửa để dừng session](docs/screenshots/drag.png)

- Thả ở cửa là dừng ngay, không hỏi lại. Thả chỗ khác thì ninja về chỗ cũ.
- Cuộc trò chuyện vẫn còn, mở lại bằng `claude --resume`.
- Cửa sổ bạn đang ngồi thì không dừng kiểu này được (dùng `/exit`).
- Làm được ở `/dojo`, ở khung ghép cạnh ô prompt và ở lệnh `dojo`. Cần kitty, Ghostty hoặc Windows Terminal.
- Không muốn có thì tắt **Drag to stop** trong Settings.

## `/dojo war`: Claude làm tướng

Với một việc lớn, gõ `/dojo war` rồi chọn đội hình, sau đó viết nhiệm vụ như bình thường. Claude ở cửa sổ này thành tướng: chia việc cho lính (subagent), gọi Metsuke soát lại, và là người duy nhất báo cáo cho bạn. Báo cáo xong thì lính về, còn tướng nghỉ và chờ: prompt kế tiếp của bạn là nhiệm vụ kế tiếp. Trận chỉ tắt khi bạn gõ `/dojo war off`, hoặc bấm **Retreat** hai lần trong bảng `/dojo war`.

![Dojo và dashboard khi có trận](docs/screenshots/war.png)

| Plan | Hợp với |
| --- | --- |
| 忍 Shinobi | Việc nhẹ, ít tốn hạn mức |
| 侍 Samurai | Đa số việc |
| 鬼 Oni | Dốc hết sức, chậm và tốn |
| Advanced | Tự chọn model và effort cho từng vai |

- Bạn đặt số lính tối đa cùng lúc, và chọn cả đội chung một thư mục hay mỗi lính một git worktree.
- Tướng đang nghỉ (chưa có nhiệm vụ, vừa xong một nhiệm vụ, hoặc bạn vừa bấm `Esc`) thì gõ lại `/dojo war` để sửa đội hình, nhấn `x` hai lần để rút quân.
- Muốn gọi thêm một tiến trình Claude khác, tướng phải hỏi bạn trước.
- Trong trận, Dojo treo màn và cờ, ninja mặc giáp theo vai, dashboard có khung đỏ, huy hiệu quân số và mỗi lính một thanh kiếm bay. Tắt trận thì mọi thứ về như cũ. Không thích thì tắt **War look** trong Settings.

### Mỗi trận một doanh trại

Cửa sổ xuất quân rời Dojo chung sang doanh trại riêng: mở `/dojo` hay ghép cạnh ô prompt ở đó chỉ thấy tướng và lính của chính trận ấy. Dojo chung vẫn ở cảnh thời bình với các cửa sổ còn lại. Tắt trận thì ninja quay về, và bạn lại thấy mọi người.

- Có từ hai dojo trở lên thì hiện thanh tab: `道 Shared` là Dojo chung, mỗi `戦` là một trận. Bấm vào tab để chuyển; tab có dấu `?` là ở đó đang có người cần bạn.
- Gõ `/dojo` lại lúc nào cũng về trận của cửa sổ đang đứng.
- Lệnh `dojo` ở terminal, nếu có trận đang chạy, mở màn hình chọn trước:
![Chọn doanh trại của trận đang chạy, rồi Tab qua lại giữa nó và Dojo chung](docs/screenshots/war-tabs.gif)

## `/plist`: mọi session trên máy

Giống `/resume` nhưng cho cả máy: mọi session đang chạy ở bất kỳ thư mục nào, có cửa sổ hay chạy nền, đang làm hay đang nghỉ, câu bạn hỏi gần nhất và RAM đang chiếm.

![Danh sách session của /plist](docs/screenshots/plist.png)

| Phím | Tác dụng |
| --- | --- |
| Mũi tên lên, xuống | Chọn session |
| `Enter` hoặc `[ open ]` | Session chạy nền: mở một cửa sổ terminal mới với `claude attach`. Session đang có cửa sổ: đưa cửa sổ đó lên trước (mới làm được trên Hyprland, nơi khác thì cho biết thư mục của nó) |
| `k` hai lần, hoặc bấm `[ stop ]` hai lần | Dừng session |
| `r` | Đọc lại danh sách |
| `Esc` | Đóng |

Trên Windows, dừng session đang có cửa sổ thì được, nhảy tới cửa sổ của nó thì chưa.

## Bật/tắt từng phần

`/dojo settings` (tab 6). Lựa chọn được nhớ cho mọi phiên.

![Tab Settings](docs/screenshots/settings.png)

| Công tắc | Tắt đi thì |
| --- | --- |
| **Everything** | Tắt hết một lần: còn lại Claude Code gốc. Bấm lần nữa để bật hết |
| Welcome ninja | Màn hình chào và mascot mặc định của Claude |
| Small ninja | Không còn gì cạnh ô nhập |
| Companions | Ninja đứng một mình |
| Hide to read | Ninja ở lại khi bạn cuộn lên đọc |
| Drag to stop | Kéo ninja không dừng được session |
| Call me | Không gọi khi session cần bạn |
| Talk | Ninja không nói |
| Toasts | Không thông báo lên cấp, thành tích |
| Weather | Không có hoa, tuyết rơi |
| Dashboard | Ẩn status line của bản này |
| Dashboard motion | Dashboard đứng yên |
| Spinner words | Chữ chờ mặc định của Claude |
| Example prompts | Gợi ý mặc định trong ô nhập |
| Prompt edge | Không có vạch đỏ |
| Code headers | Khối code như gốc |
| War look | Dojo và dashboard giữ như thường khi có trận, và mọi cửa sổ ở chung một Dojo |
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
windows/     phần dành cho Windows, install.ps1 ghép vào khi cài
scripts/     phần sửa settings.json dùng chung cho hai script cài
```

```bash
claude plugin validate flow # phần dành cho Windows: xem windows/README.md
claude plugin test flow
```

Cây thư mục, danh sách chức năng và các quy tắc của dự án nằm trong [PROJECT_BRIEF.md](PROJECT_BRIEF.md).

Trailer được dựng từ bộ vẽ của mod, ảnh chụp lấy từ các phiên demo; dữ liệu trong đó đều là giả.

## Ghi nhận

Ý tưởng ngồi xem agent làm việc trong một căn phòng pixel art đến từ [pixtuoid](https://github.com/pixtuoid/pixtuoid).

Đây là dự án cá nhân, không liên kết với và không được Anthropic bảo trợ.

## Giấy phép

[MIT](LICENSE): bạn được dùng, sửa và chia sẻ lại miễn phí, chỉ cần giữ dòng bản quyền.
