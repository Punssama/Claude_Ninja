# Phần dành cho Windows

Cần PowerShell 7 trở lên (`pwsh`), cả để cài lẫn khi chạy. Windows PowerShell 5.1 không được hỗ trợ.

`flow/` ở gốc repo là mod cho Linux và macOS, không có gì của Windows trong đó. Thư mục này chỉ chứa những file **mới** hoặc **khác** trên Windows. `install.ps1` chép `flow/` ra chỗ tạm, ghép `windows/flow/` lên trên, rồi mới cài.

## Lệnh

```bash
node windows/port.mjs check            # file nào của flow/ đã đổi mà ở đây có bản riêng
node windows/port.mjs update           # ghi lại là đã đưa các thay đổi đó sang đây
node windows/port.mjs merge <thư mục>  # ghép lên một bản chép của flow/
```

`base.json` ghi lại những file của `flow/` có bản riêng ở đây, đúng như lúc phần này được làm. File nào đã đổi từ đó thì `merge` từ chối và không chép gì: Windows cài bản gốc như Linux, còn hơn cài một bản ghép không khớp.

Kiểm tra trước khi đưa lên (trên máy nào cũng được):

```bash
rm -rf /tmp/flow-windows && cp -r flow /tmp/flow-windows && node windows/port.mjs merge /tmp/flow-windows
claude plugin validate /tmp/flow-windows && claude plugin test /tmp/flow-windows
node --test windows/feed.test.mjs      # lệnh `dojo` ngoài terminal, thứ mà lệnh trên không nạp được
```

Chạy `claude plugin test flow` trên Windows thì có 7 test hỏng, vì chúng so đường dẫn kiểu Linux. Bản ghép ở trên có test đã sửa, chạy được trên cả hai.

## Trang `/dojo` có tranh, trên Windows Terminal

Claude Code chỉ gửi ảnh theo giao thức kitty, còn Windows Terminal chỉ hiểu sixel. `hooks/easel.ts` làm cầu nối:

1. Mod tô chỗ của sảnh bằng ký tự vô hình U+2800.
2. Một tiến trình PowerShell (đoạn C# nằm trong `easel.ts`, gửi qua `$.process.open` và `$.process.send`) gắn vào console của Claude, đọc màn hình, và vẽ sixel lên **đúng những ô đó**.
3. Ô nào chứa thứ khác, như chat, thông báo hay câu hỏi, thì không bao giờ bị vẽ đè. Khi U+2800 hiện lại thì vẽ lại.

Cần nhớ khi sửa:

- Dưới tranh, tiến trình đó để lại một loại dấu cách khác nhau theo hàng (`Marks`), để nhận ra màn hình đã trôi.
- Mỗi cảnh mới phải đổi màu của U+2800 (`fillerOf` trong `hall.ts`). Chỉ khi đó Claude Code mới viết lại mọi ô.
- Nó tự kiểm tra cửa sổ có thuộc Windows Terminal 1.22 trở lên không, vì PowerShell mở từ Start không có `WT_SESSION`. Console kiểu cũ mở ra từ trong Windows Terminal thì ngược lại: có `WT_SESSION` mà không phải, nên loại cửa sổ (`ConsoleWindowClass`) được xem trước. Không phải, hoặc nó hỏng, thì sảnh được vẽ bằng ký tự (`hall/mosaic.ts`, `ink.tsx`). Ở đó vẫn kéo được ninja ra cửa, chỉ không có chữ trên cửa.
- Đóng Dojo rồi thì trong vòng khoảng một phút nó được cho nghỉ. Claude thoát thì nó thoát theo.
- Sixel trong Windows Terminal tính mỗi ô là 10×20 điểm, bất kể phông chữ.
- Tiến trình đó cần khoảng nửa giây để khởi động, vì PowerShell biên dịch C# mỗi lần. Trong lúc ấy chỗ của sảnh để trống.
- Một Client vẽ tối đa 100000 ký tự, và chữ trong cả một Pane cũng có giới hạn: phần thừa bị cắt, chỉ có một dòng WARN trong `--debug-file`.

## Dojo ghép cạnh chat

Mỗi khi một hàng trên màn hình đổi, Claude Code gửi `ESC[K` xóa **cả hàng** rồi viết lại, và tranh sixel nằm cùng hàng mất theo. Ghép cạnh chat bằng cách ở trên thì tranh chớp liên tục, có vẽ lại nhanh mấy cũng vậy. Trang toàn màn hình không bị, vì không chung hàng với thứ gì cử động.

Vì vậy `hooks/beside.ts` mở một ô riêng của Windows Terminal (`wt -w 0 split-pane`), chạy lệnh `dojo` trong đó với `--beside <pid> <số>`. Số đó nằm trong `$.store` (`beside/<pid>`): xóa đi, hoặc ghi số mới, thì ô cũ tự đóng. Claude thoát thì nó cũng đóng. Không mở được ô thì Dojo ghép cạnh được vẽ bằng ký tự.

`-w 0` là cửa sổ được dùng gần nhất, không hẳn là cửa sổ của Claude. Đổi sang cửa sổ khác trước khi ô kịp mở thì ô nằm ở cửa sổ kia. Chưa có cách hỏi Windows Terminal xem một tiến trình nằm ở cửa sổ nào.

Cách vẽ sixel và ký tự học theo [pixtuoid](https://github.com/pixtuoid/pixtuoid) (MIT).

## Những chỗ khác

- **Dừng session:** Windows không có TERM. `windows.ts` gửi Ctrl+C qua console của chính session, Claude Code tự dọn như khi `/exit`; sau 4 giây còn sống mới dừng hẳn. `procStart` trong file session là FILETIME (UTC) lúc tiến trình bắt đầu.
- **Thông báo của Windows:** `alert.ts` ở đây là bản của `flow/` cộng thêm phần này. Chỉ `powershell.exe` 5.1 có sẵn trong Windows gọi được API thông báo (`pwsh` 7 thì không), nên nó được dùng cho đúng việc đó. Tên và lời của thông báo đi qua stdin, không bao giờ nằm trong câu lệnh. Thông báo mang tên Windows Terminal; có câu trả lời thì nó được gỡ xuống.
- **Session còn sống không:** hỏi `tasklist`, vì không có `/proc`. Session bị tắt ngang để lại file trong `sessions/`.
- **Hàm `claude` trong PowerShell** (`shell/dojo.ps1`): PowerShell nuốt dấu `--` đầu tiên, biến `a,b` thành danh sách và giữ dữ liệu pipe trong `$input`. Hàm trả lại cả ba. Còn một chỗ sót: hai lệnh `claude` trong ngoặc ở cùng một câu, như `(claude -- a), (claude b)`, thì vẫn mất `--`. `-k:v` tới Claude thành hai chữ `-k:` và `v`.
- **Profile:** `install.ps1` chỉ ghi profile của PowerShell 7, và giữ nguyên mã hóa của file có sẵn. ExecutionPolicy đang chặn script thì nó không ghi, vì mỗi lần mở PowerShell sẽ báo lỗi đỏ. Khối `flow dojo` cũ trong profile của 5.1 thì được gỡ.

## Chưa chạy trên Windows

- Nhảy tới cửa sổ của session (`/plist` rồi Enter, `/go`, bấm vào thông báo): `procs.ts` dùng `sh` và `hyprctl`. Session chạy nền thì Enter mở được, trong một tab của Windows Terminal (`attachingOn` trong `windows.ts`); `/go` thì chưa. Một tiến trình Windows Terminal giữ mọi cửa sổ, nên từ pid không biết được cửa sổ nào.
- Tướng gọi thêm tiến trình Claude (`war/aid.ts`), và git worktree cho lính (`CATCH_UP`, `TIDY` trong `war.tsx`).

## Chưa thử

Windows 10, bấm vào thông báo, cửa sổ rộng hơn 140 cột.
