# Claude Ninja: tóm tắt dự án

Đọc file này trước khi làm tính năng. Hướng dẫn cho người dùng nằm ở [README.md](README.md).

- **Là gì:** giao diện samurai/ninja cho Claude Code. Phần chính là một mod (function-hooks plugin) tên `flow`, viết bằng TypeScript/TSX, kèm script dashboard, theme, lệnh `dojo` ở terminal và script cài.
- **Phiên bản:** 0.18.4 (`flow/.claude-plugin/plugin.json`), đã thử với Claude Code 2.1.358 trên Linux + kitty. Phần Windows là 0.18.4-windows.2 (`windows/flow/.claude-plugin/plugin.json`), đã thử trên Windows 11 + PowerShell 7.5 với 11 phiên cùng lúc (xem [Nhiều phiên cùng lúc](#nhiều-phiên-cùng-lúc)); tranh sixel trong Windows Terminal 1.25 thì thử lần cuối ở 0.18.0-windows.1. Windows PowerShell 5.1 không được hỗ trợ.
- **Nơi mod chạy:** `~/.claude/skills/flow`. Các phiên đang mở tự nạp lại ngay khi thư mục này đổi.

## Cây thư mục

```
CLAUDE.md                 nhắc đọc file này
PROJECT_BRIEF.md          file này
README.md                 giới thiệu, cách cài, cách dùng
install.sh, install.ps1   cài và gỡ (Linux/macOS, Windows)
uninstall.sh, uninstall.ps1   gỡ: gọi script cài với --uninstall, -Uninstall
.claude-plugin/           marketplace.json: cài bằng /plugin install
docs/                     video demo và ảnh chụp cho README
extras/
  statusline.cjs          in ra dashboard 5 dòng (mod chỉ tô màu và làm nó động)
  samurai.json            theme màu
scripts/settings.mjs      sửa settings.json, dùng chung cho hai script cài
shell/                    hàm `dojo` và `claude --dojo` cho bash/zsh/PowerShell
windows/                  phần dành cho Windows, không file nào của Linux đọc tới nó
  README.md               cách nó hoạt động, cách sửa
  port.mjs, base.json     ghép lên một bản chép của flow/, và kiểm tra còn khớp không
  feed.test.mjs           test cho viewer/feed.ts của cả hai hệ, chạy bằng `node --test`
  flow/                   chỉ những file mới hoặc khác flow/ (easel.ts, beside.ts, windows.ts, hall/sixel.ts, ...)
flow/                     MOD (Linux, macOS)
  .claude-plugin/plugin.json   tên, phiên bản
  types/index.d.ts        mọi kiểu dữ liệu và mọi giá trị trong $.state
  hooks/
    hooks.json            trỏ tới register.tsx
    register.tsx          cửa vào: nối mọi hook, màn hình chào, dashboard, prompt
    mascots.tsx           nghe Claude làm gì (tool, turn, subagent), báo cho ninja và Dojo
    doing.ts              lệnh hay tool nào ứng với cảnh diễn nào
    taste.ts              danh sách công tắc và lựa chọn (thuần, không đụng engine)
    choices.ts            đọc/ghi lựa chọn vào $.store
    today.ts, season.ts   mùa và trang phục theo ngày
    paint.ts, cells.ts, fold.ts, words.ts, terminal.ts, ticker.ts   tiện ích vẽ, chữ, đồng hồ

    ninja.tsx             ninja lớn ở màn hình chào
    stage.tsx, foot.tsx   ninja nhỏ, thú và phân thân cạnh ô nhập
    weather.tsx           hoa, đom đóm, lá, tuyết rơi
    rank.ts, tally.ts, stats.ts, bond.ts   cấp bậc, thành tích, chuỗi ngày, thân thiết với thú
    mascot/               hình và cảnh diễn của ninja nhỏ, thú, trang phục

    dashboard.tsx         biến chữ của statusline.cjs thành khung co giãn
    live.ts               làm dashboard động (phi tiêu bay, thanh trượt, sóng màu)
    warpaint.ts           dashboard khi có war
    pulse.ts              đồng hồ của dashboard, chỉ chạy khi cần

    gate.tsx              lệnh /dojo và trang của nó
    dojo.tsx, dojo/       các phòng: thú, trang phục, mùa, thành tích, cài đặt; chữ của sảnh
    seat.ts, arrive.ts    Dojo đứng ở đâu (toàn trang, cạnh chat, trên prompt), `claude --dojo`
    touch.tsx             chuột trên tranh của sảnh
    venues.tsx            thanh tab chuyển giữa các dojo (dojo/tabs.ts: cách xếp)
    hall.ts               sảnh tập khi có người xem: đồng hồ, ai đang ở đó
    hall/                 sảnh tập pixel art
      show.ts             cắt tranh thành ô, chỉ gửi ô nào đổi
      room.ts, yard.ts    phòng trong nhà, sân ngoài trời
      camp.ts, campart.ts   doanh trại phủ lên phòng và sân khi có war, và hình của nó
      cast.ts, acts.ts    ai đang ở đó, làm gì, từng động tác
      ninja.ts, muster.ts   hình ninja, quân phục của tướng, lính, Metsuke
      friends.ts, things.ts   thú, đồ vật
      words.ts, font.ts   tên dưới chân, bảng trên tường, phông pixel
      clans.ts, guests.ts, watch.ts, deeds.ts   các cửa sổ khác, đọc từ file của chúng
      venues.ts           có những dojo nào: một cái chung, mỗi trận war một doanh trại
      posts.ts            cửa sổ báo trận của mình cho các cửa sổ khác qua $.store
      stop.ts, areas.ts, garden.ts, brush.ts, png.ts   dừng session, chỗ đứng, cảnh vườn, cọ vẽ, PNG

    war.tsx               /dojo war: xuất quân, giới hạn, kết thúc
    council.tsx, war/table.ts   bảng chọn trước trận
    war/plan.ts           các plan và model/effort của từng vai
    war/orders.ts         mệnh lệnh cho tướng, lính, Metsuke
    war/aid.ts            gọi thêm tiến trình Claude, chặn tự mở Claude

    plist.tsx, list.tsx, procs.ts   /plist
    tell.tsx              /tell
    alert.ts              gọi bạn khi session cần, nhắc lại, đếm ai đang chờ, và /go
    needs.ts              /dojo needs: báo việc đang hỏi cho cửa sổ khác, và nhận câu trả lời từ đó
    hall/asks.ts          việc đang hỏi và câu trả lời được ghi trong $.store thế nào (thuần)
    dojo/needs.ts         phòng Needs: cách vẽ, và các chốt chống duyệt nhầm (thuần)
  viewer/                 lệnh `dojo` ngoài terminal, dùng lại hooks/hall; choose.ts: màn hình chọn dojo
  tests/                  test, chạy bằng `claude plugin test flow`
```

## Lệnh

### Trong Claude Code

| Lệnh | Tác dụng |
| --- | --- |
| `/dojo` | Mở Dojo ở tab xem lần trước (Claude đang làm thì vào sảnh tập) |
| `/dojo dojo`, `/dojo yard` | Sảnh tập, sân ngoài trời |
| `/dojo dock`, `/dojo close` | Ghép Dojo cạnh ô prompt, cất đi |
| `/dojo companions`, `outfit`, `season`, `scrolls`, `settings` | Các phòng còn lại |
| `/dojo war [nhiệm vụ]` | Mở bảng xuất trận; đang có trận mà tướng nghỉ thì mở để sửa hoặc rút quân (Retreat, bấm hai lần) |
| `/dojo war off` | Kết thúc trận, lúc nào cũng được |
| `/plist` | Mọi session Claude Code trên máy: mở hoặc dừng |
| `/tell <số> <lời nhắn>` | Nhắn cho Claude ở cửa sổ khác |
| `/go [số]` | Nhảy tới cửa sổ đang cần bạn, hoặc cửa sổ theo số |
| `/dojo needs` | Mọi cửa sổ đang chờ bạn, trả lời luôn từ đó |

### Ở terminal

| Lệnh | Tác dụng |
| --- | --- |
| `claude --dojo` | Mở Claude với Dojo ghép cạnh |
| `dojo` | Sảnh tập ở cửa sổ riêng, gom mọi session (cần kitty, Ghostty, hoặc terminal có sixel như Windows Terminal). Có war thì chọn dojo trước |
| `./install.sh`, `install.ps1` | Cài, cập nhật |
| `./uninstall.sh`, `uninstall.ps1` | Gỡ, trả cấu hình về như cũ |

### Phím

- **Trong Dojo:** `1` đến `7` đổi tab, mũi tên hoặc `hjkl` để chọn, `Enter` chọn, `t` đổi ánh sáng, `y` ra sân, `d` sang dojo khác, `Esc` đóng; giữ chuột kéo ninja ra cửa để dừng session đó.
- **Lệnh `dojo`:** `Tab` hoặc `d` sang dojo khác, `m` về màn hình chọn, `t`, `y`, `q`. Màn hình chọn: mũi tên và `Enter`, số, hoặc bấm chuột.
- **Bảng war:** mũi tên để chọn và đổi, `Enter` xuất trận hoặc áp dụng, `x` hai lần rút quân, `Esc` đóng.
- **Phòng Needs:** mũi tên và `Enter`; `a` cho phép, `d` từ chối, rồi `y` để xác nhận (`n` để thôi); `g` tới cửa sổ đó.
- **`/plist`:** `Enter` mở, `k` hai lần dừng, `r` đọc lại. Session đang chọn vừa kết thúc thì không session nào được chọn thay, để bấm thừa `k` không dừng nhầm; mũi tên chọn tiếp từ chỗ cũ.

## Chức năng

| Phần | Mô tả |
| --- | --- |
| Màn hình chào | Ninja lớn, cấp bậc, chuỗi ngày, lịch 14 ngày, tục ngữ |
| Ninja nhỏ | Diễn theo việc Claude làm; subagent là phân thân; biến mất khi bạn cuộn lên đọc |
| Thú đồng hành | Tối đa 3 trong 7 con, thân thiết dần |
| Dojo | Một sảnh chung cho mọi cửa sổ, mỗi cửa sổ một số và một màu; đông thì ra sân; theo mùa và giờ thật |
| Dashboard | Giới hạn 5 giờ, context, giới hạn tuần, model, việc đang làm, chi phí; có chuyển động |
| Quản lý session | `/plist`, kéo ninja ra cửa |
| Gọi bạn | Thông báo khi session cần bạn hoặc xong việc dài, nhắc lại sau mỗi 5 phút; bấm để nhảy tới |
| Needs | Xin quyền và câu hỏi của mọi cửa sổ, kể cả subagent và session nền, xem và trả lời ở một chỗ; dashboard hiện `用` và số việc đang chờ |
| War | Claude là tướng, chia việc cho lính (subagent), Metsuke duyệt, tướng báo cáo |
| Giao diện khi có war | Dojo thành doanh trại, ninja mặc quân phục, dashboard đỏ thẫm có huy hiệu quân số, model và effort thật của tướng (cả ba vai thì ở dòng `flow: 戦 War` phía trên); tắt trận thì về như cũ |
| Nhiều dojo | Mỗi trận một doanh trại chỉ có người của trận đó; các cửa sổ khác ở Dojo chung. Có từ hai dojo thì hiện tab |
| Lặt vặt | Theme Samurai, thời tiết, chữ chờ, vạch đỏ ở prompt, tiêu đề khối code |

### Needs

**Để làm gì:** mở nhiều cửa sổ Claude, cửa sổ nào cũng có thể đứng chờ bạn. Tab 7 của Dojo gom hết lại một chỗ để đọc và trả lời, không phải đi từng cửa sổ.

Phòng nào của Dojo thì mở bằng tùy chọn của `/dojo`, không đặt lệnh riêng: `/needs` đã bỏ ở 0.18.2 vì vậy.

**Cách dùng:** gõ `/dojo needs` ở bất kỳ cửa sổ nào. Dòng trên cùng là việc chờ lâu nhất và được mở sẵn; khung bên dưới có lệnh đầy đủ và tên việc của subagent đang hỏi.

- `a` cho phép hoặc `d` từ chối, rồi `y` để gửi (`n` là thôi). Câu hỏi thì chọn đáp án rồi `y`. `g` tới cửa sổ đó.
- Kế hoạch hiện tên (dòng tiêu đề của nó) trong danh sách. Tên hoặc lệnh bị cắt thì rê chuột vào dòng đó, dòng trên cùng hiện đủ.
- Trong Dojo, phân thân hay lính đang hỏi có dấu `?` và chữ "needs you" riêng, ngoài dấu `?` của ninja chính. Dojo biết lính nào qua trường `agent` trong `needs/<session>` (`asking` trong `News`), nên tắt Needs you thì chỉ còn dấu `?` của ninja chính.
- Lệnh dài phải bấm `Read on` tới cuối mới có nút Allow.
- Trả lời xong thì không việc nào tự mở tiếp: bấm `↓` để mở việc kế.
- Vẫn trả lời ở cửa sổ gốc được, bên nào trước thì tính bên đó.
- Kế hoạch (`ExitPlanMode`), câu hỏi chọn nhiều đáp án và nhiều câu hỏi cùng lúc chỉ xem được ở đây, trả lời thì tới cửa sổ gốc.
- Dashboard hiện `用` và số cửa sổ đang chờ; ai chờ quá 5 phút thì được nhắc lại. Tắt bằng công tắc Needs you.

**Cách hoạt động:** mỗi cửa sổ ghi việc nó đang hỏi vào `needs/<session>` trong `$.store`; cửa sổ khác ghi câu trả lời vào `answer/<session>/<việc>`, cửa sổ hỏi đọc 0,7 giây một lần **chỉ khi đang có việc hỏi**. Cửa sổ không có mod này, hoặc hỏi thứ không hook nào nghe được, thì chỉ hiện là đang chờ.

- **Xin quyền của Claude chính:** hook `classic.PermissionRequest` chạy song song với hộp hỏi, bên nào trả lời trước thì tính. Hook chỉ có vài giây của riêng nó, nhưng lúc chờ một chương trình thì không bị tính giờ, nên nó chờ `cat` (Windows: `findstr`) cho tới khi được đóng.
- **Xin quyền của subagent:** hộp hỏi **chờ hook xong mới hiện**, nên hook phải buông ngay, nếu không subagent đứng chờ mà không ai thấy. Có câu trả lời từ xa thì `helped` gọi `next(e)` lần thứ hai, và lần này hook cho phép. Hộp cũ còn đó tới khi lệnh chạy xong, nên `tool.run` chặn lần chạy thứ hai.
- **Câu hỏi (`AskUserQuestion`):** trả lời thay ngay ở `tool.call`.
- Hook không được báo khi bạn trả lời tại cửa sổ gốc: `callEnded` và `tool.run` cho biết việc đã xong.
- Bấm `Esc` ở cửa sổ gốc thì Claude Code ngắt ngang hook mà **không** tắt chương trình hook đang chờ: `hold` phải tự đóng nó khi hết chờ, dù kết thúc kiểu gì.
- `claude -p` không có ai ngồi đó nên không giữ gì cả.

Chống duyệt nhầm, đừng bỏ khi sửa: mọi câu trả lời, kể cả chọn đáp án cho câu hỏi, đều xác nhận bằng **phím khác** (khung không báo phím đang bị giữ, nên bấm hai lần cùng một phím là không đủ); nội dung dài phải xem tới cuối; việc đang mở biến mất thì không việc nào được mở thay; ký tự tàng hình và đổi chiều chữ được viết ra thành `\u{...}`; quá 30000 ký tự thì chỉ xem; mỗi lần chỉ cho phép một việc.

**Đã thử (27/12/2026):**

- Linux, cửa sổ thật với câu trả lời giả lập: cho phép, từ chối, trả lời ở cửa sổ gốc, câu hỏi, lệnh dài, hai cửa sổ cùng hỏi, hai lệnh giống hệt nhau, giữ phím, nhấp đúp bằng chuột, `Esc`, nhắc sau 5 phút, thông báo và bấm vào nó, tắt công tắc, `claude -p`.
- Linux, war thật với hai lính Haiku cùng xin quyền: cho phép một, từ chối một, tướng báo lại đúng.
- Windows (29/12/2026, 0.18.4, câu trả lời giả lập, bấm phím và chuột bằng script): cho phép, từ chối, trả lời ở cửa sổ gốc trong lúc danh sách đang mở, hai bên cùng trả lời một lúc, câu hỏi, lệnh dài, lệnh quá 30000 ký tự, kế hoạch, câu hỏi nhiều đáp án, hai câu hỏi cùng lúc, giữ `a` và `Enter`, nhấp đúp vào Allow và vào đáp án, `Esc`, tắt ngang cửa sổ đang hỏi. Không sót `findstr` nào.

**Lỗi đã gặp và đã sửa, đừng để quay lại:** giữ `Enter` tự chọn đáp án đầu tiên của câu hỏi (vì thế câu hỏi cũng phải xác nhận); `Esc` để lại tiến trình `cat`. Cả hai có test trong `tests/needs.test.tsx`.

**Chưa thử:** giữ một việc đang hỏi hơn một giờ. Khi duyệt subagent từ xa, lệnh đi qua các bước kiểm tra hai lần, nên hook `PreToolUse` riêng của người dùng có thể chạy hai lần (mới đọc từ code).

### Nhiều phiên cùng lúc

- **Một phiên, một số, ở mọi nơi.** Số trên áo ninja, trong thông báo, `/dojo needs`, `/plist`, `/tell`, `/go` và lệnh `dojo` là cùng một số, ghi ở khóa `plates` trong `$.store` (`numbered` trong `hall/clans.ts`). Trước 0.18.1 mỗi cửa sổ tự đánh số, nên `/tell 4` có thể tới nhầm phiên.
- Số đi theo tiến trình (phiên nền thì theo job), nên `/clear` không đổi số. Đóng cửa sổ 30 phút thì số đó mới được cấp lại.
- Dojo chung chứa 7 ninja (`MOST_CLANS`). Đông hơn thì phiên đang chờ bạn được vào trước, rồi tới phiên đang làm, phiên nghỉ đứng ngoài.
- Nhảy tới cửa sổ trên Hyprland thì đưa con trỏ chuột theo (`follow` trong `procs.ts`), trừ khi `input:follow_mouse` là 0. Không làm vậy thì con trỏ nằm ở cửa sổ bên cạnh, và nhích chuột là mất chỗ.
- Claude Code tự gửi thông báo riêng "Claude needs your permission", không ghi tên phiên, mod không chặn được. Mở nhiều phiên thì nó che hết màn hình: đặt `preferredNotifChannel` là `notifications_disabled` (mục Notifications trong `/config`) để chỉ còn thông báo có tên của mod.
- Muốn thử thông báo bằng script thì đừng gõ vào cửa sổ đang hỏi: có phím gõ là Claude Code coi như bạn đang nhìn nó. Giao việc qua `/tell`.

Đã thử ngày 27/12/2026 (Linux, câu trả lời giả lập): 11 phiên, gồm 3 war, 5 cửa sổ thường, 3 phiên nền. 14 việc hỏi cùng lúc và 22 việc tới dồn dập đều được trả lời đúng từ một chỗ, không lệnh nào chạy hai lần. Tắt ngang, đóng, `/clear`, dừng từ `/plist`, kéo ninja ra cửa đều chỉ ảnh hưởng đúng phiên đó. Khoảng 1,1 GB RAM cho 11 phiên.

Đã thử ngày 29/12/2026 (Windows, câu trả lời giả lập, console không có cửa sổ): cũng 11 phiên và 14 việc hỏi cùng lúc, kết quả như Linux. RAM khoảng 2,5 GB cho 11 phiên, CPU lúc nghỉ 2,4–3,5% một nhân mỗi cửa sổ (cửa sổ điều khiển 7,9%). Tìm ra một lỗi: lệnh `dojo` trên Windows (và Dojo ghim cạnh chat, vì nó chạy cùng lệnh) đánh số riêng, do `windows/flow/viewer/feed.ts` thiếu bước đọc `plates`. Đã sửa ở windows.2, có test trong `windows/feed.test.mjs`.

Dojo trong phiên nền (`claude agents`, `claude attach`) trên Windows vẽ bằng ký tự, không có tranh: Claude Code không đưa `WT_SESSION` cho phiên nền, nên `IsShown` trong `easel.ts` tự từ chối. Ra vào lại vẫn vẽ đủ.

### War

- **Vai:** General (session chính), Metsuke (duyệt, không sửa gì, có thể tắt), Soldiers (số tối đa cùng lúc).
- **Plan:** 忍 Shinobi (`eco`), 侍 Samurai (`medium`), 鬼 Oni (`max`) chọn sẵn model và effort; Advanced (`advanced`) tự chỉnh từng vai. Trong ngoặc là id được lưu, đừng đổi.
- **Ground:** chung một thư mục (mặc định) hoặc mỗi lính một git worktree.
- Trận chỉ tắt khi người dùng gõ `/dojo war off` hoặc bấm Retreat rồi Sure. Tướng báo cáo xong thì trận về trạng thái nghỉ (`stage: 'armed'`, `isIdle`): lính về, giáp và doanh trại vẫn còn, prompt kế tiếp là nhiệm vụ kế tiếp và mang lại đủ mệnh lệnh.
- `/clear` không tắt trận: đoạn chat mới có lại trận đó, đang nghỉ (`leaveTalk` trong `war.tsx`). `/resume` sang đoạn chat khác thì trận tắt.
- Chỉ sửa được trận khi đang nghỉ: chưa giao nhiệm vụ, hoặc tướng đã dừng.
- Muốn gọi thêm tiến trình Claude, tướng phải hỏi người dùng trước.

Giao diện khi có war đi từ một chỗ, `tellStatus` trong `war.tsx`, chạy mỗi khi trận đổi:

- `warSight` (`$.state`): cho dashboard của cửa sổ này.
- `news.war`: cho Dojo của cửa sổ này.
- `at-war/<session>` (`$.store`, dùng chung mọi cửa sổ): cho Dojo ở cửa sổ khác và lệnh `dojo`. Xóa khi tắt trận; cửa sổ bị tắt ngang thì cửa sổ mở sau dọn giúp. Không đoán war từ file subagent nữa.

Xem dojo nào (`venueFor` trong `hall/venues.ts`): cái được chọn bằng tay, rồi trận của chính cửa sổ, rồi Dojo chung. Trận của cửa sổ này bắt đầu hay kết thúc, hoặc gõ lại `/dojo`, thì bỏ lựa chọn bằng tay. Tắt War look thì chỉ còn một Dojo chung như thời bình. Tiến trình Claude do tướng gọi thêm vẫn ở Dojo chung.

### Công tắc (`/dojo settings`)

Everything, Welcome ninja, Small ninja, Companions, Hide to read, Drag to stop, Call me, Needs you, Talk, Toasts, Weather, Dashboard, Dashboard motion, Spinner words, Example prompts, Prompt edge, Code headers, War look, Samurai colors.

## Quy tắc đã chốt

1. Mọi thứ thêm vào Claude Code gốc phải có công tắc trong Settings. Thêm công tắc: `Feature` trong `types/index.d.ts`, `FEATURES` trong `hooks/taste.ts`, `SWITCHES` trong `hooks/dojo/rooms.ts`, số đếm trong `tests/dojo.test.tsx`.
2. Phòng Dojo luôn là 560×290 điểm ảnh (cao tới 580). Đổi cỡ cửa sổ chỉ đổi cỡ tranh, không đổi chi tiết.
3. CPU lúc nghỉ chủ yếu là ninja ở màn chào: cửa sổ 170×46 còn thấy màn chào dùng 5–11%, khi nó trôi khỏi tầm nhìn còn 1,4–2,2% (đo 27/12/2026). So CPU thì so hai cửa sổ cùng cỡ, cùng trạng thái màn chào.
   Dojo nằm trong nền: đo lại CPU sau khi sửa nó. Thứ động phải ít và lặp ngắn, vì mỗi ô tranh đổi là một PNG mới.
4. Chữ trên tranh vẽ bằng phông pixel; chữ của terminal đè lên tranh sẽ có nền đen.
5. Giao diện chữ tiếng Anh, tên gọi thống nhất là "Dojo". Hàng Metsuke nằm ngay dưới General.
6. Dòng code mới tối đa 102 cột, không dấu chấm phẩy, nháy đơn; comment nói lý do.
7. Repo công khai: không để email, đường dẫn riêng hay khóa trong file và commit. Chỉ commit, push khi được yêu cầu.
8. `flow/` là của Linux và macOS. Cái gì chỉ dành cho Windows thì nằm trong `windows/flow/`, không thêm vào `flow/`.

## Cách làm một tính năng

1. Làm trong repo này, **không sửa trực tiếp `~/.claude/skills/flow`**: phiên đang mở sẽ nạp bản dở dang.
2. Tăng `version` trong `plugin.json`, viết test.
3. Kiểm tra: `claude plugin validate flow` (cả kiểu dữ liệu) và `claude plugin test flow`.
4. Thử trong cửa sổ thật với một `HOME` riêng, ở cỡ 93×41 và 171×41.
5. Sao lưu bản đang cài, rồi chép sang một lượt: `rsync -a --delete --exclude .claude-plugin/types --exclude .claude-plugin/tsconfig.json flow/ ~/.claude/skills/flow/`
6. Chạy `node windows/port.mjs check`. Nó báo file nào của `flow/` đã đổi mà Windows có bản riêng: đưa thay đổi đó sang `windows/flow/`, rồi `node windows/port.mjs update`. Bỏ qua bước này thì Linux vẫn chạy, còn Windows sẽ cài bản gốc, không có tranh Dojo.
7. Có đụng `viewer/feed.ts` của bên nào thì chạy `node --test windows/feed.test.mjs`: `claude plugin test` không nạp được file dùng `node:fs`, nên không thấy lỗi ở đó.
8. Cập nhật file này.

## Windows và macOS

macOS: chưa thử. Windows: xem [windows/README.md](windows/README.md), có cách hoạt động, cách kiểm tra và những chỗ chưa chạy. Cần PowerShell 7 trở lên. `install.ps1` vẫn phải là ASCII và cú pháp mà 5.1 đọc được, để người chạy nhầm bằng 5.1 thấy lời nhắc thay vì một loạt lỗi.

## Giới hạn của Claude Code đã gặp (2.1.358)

- `prompt.submit`, `session.start`, `session.end`, `ui.close`, `tool.call` chỉ móc được một lần khi không có matcher: gom vào `register.tsx` và `mascots.tsx`.
- `$.command.run` gọi một lệnh của chính mod này từ trong hook của nó thì không có câu trả lời: dùng chung một hàm.
- `$` chỉ được truyền vào hàm khai báo bằng `function` ở đầu file, không vào hàm mũi tên của file khác.
- `session.state` báo `busy` cả khi một lệnh `/` đang chạy: muốn biết Claude có đang làm thì dùng `turn.start` và `turn.complete`.
- Chữ một lệnh trả về giữa lượt chỉ hiện khi hết lượt; toast hiện ngay (nhưng bị trang toàn màn hình che).
- Loại subagent đăng ký giữa lượt chỉ gọi được từ lượt sau.
- `/clear` xóa `$.state` nhưng giữ biến của module: thứ cần giữ thì đọc ở `session.end` rồi ghi lại sau đó (`register.tsx`).
- Sau khi nạp lại, biến của module mất, `$.state` còn (có thể do bản cũ ghi): đọc cẩn thận.
- Client đang mở được gọi một lần với props cũ sau khi nạp lại; đổi hình dạng props thì đổi `key`.
- Dashboard chỉ nhận model và `/effort` của cửa sổ: không biết mức mà `turn.step` đặt cho từng lượt, cũng không biết đang xem tab của subagent nào. Khi có war, `lead` trong `warpaint.ts` lấy của tướng từ plan (`warSight.general`), còn `tellWar` trong `war.tsx` ghi đủ ba vai.
- Một lượt vẽ có thể bắt đầu trước khi cửa sổ đóng và xong sau đó: đừng để nó đổi trạng thái. `closings` trong `gate.tsx` lo việc này cho Dojo, nếu không thì sảnh chạy ngầm mãi sau khi đóng.
- Claude nhận tin từ `/tell` có thể tự nhắn trả lại, làm cửa sổ gửi chạy thêm một lượt.
- Hai phiên khác nhóm chế độ quyền (ví dụ gửi từ chế độ thường sang phiên bỏ qua mọi quyền) thì tin `/tell` bị giữ lại ở phiên nhận, chờ người dùng cho qua, dù bên gửi thấy "Sent". Phiên đó hiện trong `/dojo needs` là đang chờ `permission prompt`.
- StatusLine chỉ chứa Box, Text, Link, không có Client.
- Một Client vẽ tối đa 100000 ký tự (cây JSON); chữ trong cả một Pane cũng có giới hạn tương tự, phần thừa bị cắt và chỉ có một dòng WARN trong `--debug-file`.
- Client tự vẽ thì xóa cả vùng của nó, kể cả tranh bên dưới.
- `surface.post` mỗi khung hình chỉ giao một tin, tin sau đè tin trước: luôn gửi trọn trạng thái.
- `$.prompt.submit` từ chối chữ bắt đầu bằng `/`: dùng `$.command.run`.
- Worktree của subagent tạo từ `origin/<nhánh chính>`, không phải từ HEAD.
- JetBrainsMono Nerd Font Mono thiếu nhiều ký hiệu nhỏ: chỉ dùng ký tự đã có trong code.
- Bấm `Esc` thì hook đang chạy bị ngắt, nhưng chương trình nó mở bằng `$.process.open` vẫn sống: đóng nó trong `finally`.
