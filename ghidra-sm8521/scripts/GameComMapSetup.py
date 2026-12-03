# Tiger Game.Com Memory & Header Annotator for Ghidra
# @category TigerGameCom
# @author Cub Spiele.Com Contributors

from ghidra.program.model.symbol import SourceType

def label_addr(addr_int, name, comment=None):
    addr = toAddr(addr_int)
    sym_table = currentProgram.getSymbolTable()
    if not sym_table.getPrimarySymbol(addr):
        createLabel(addr, name, True)
    if comment:
        setEOLComment(addr, comment)

def scan_cart_header():
    mem = currentProgram.getMemory()
    sig = bytearray(b"TigerDMGC")
    for block in mem.getBlocks():
        if not block.isInitialized():
            continue
        start = block.getStart()
        size = block.getSize()
        if size < 0x20:
            continue
        try:
            buf = bytearray(size)
            block.getBytes(start, buf)
            idx = buf.find(sig)
            if idx >= 5:
                hdr_off = idx - 5
                hdr_addr = start.add(hdr_off)
                game_id = ((buf[hdr_off + 0x1A] & 0xFF) << 8) | (buf[hdr_off + 0x1B] & 0xFF)
                title = bytes(buf[hdr_off + 0x0E:hdr_off + 0x1A]).decode("ascii", errors="replace").strip("\x00 ")
                entry_addr = ((buf[hdr_off + 0x02] & 0xFF) << 8) | (buf[hdr_off + 0x03] & 0xFF)
                print("[GameComMapSetup] Found TigerDMGC header at %s | Title: '%s' | GameID: $%04X | Entry: $%04X" % (
                    hdr_addr, title, game_id, entry_addr))
                createLabel(hdr_addr, "TIGER_DMGC_HEADER", True)
                setPlateComment(hdr_addr, "Tiger Game.Com Cartridge Header\nTitle: %s\nGame ID: $%04X\nEntry Vector: $%04X" % (
                    title, game_id, entry_addr))
        except Exception as e:
            print("[GameComMapSetup] Skipped block %s: %s" % (block.getName(), e))

def main():
    print("[GameComMapSetup] Annotating Tiger Game.Com hardware & BIOS RAM layout...")

    # Internal RAM BIOS variables ($00A0-$03FF)
    label_addr(0x00A0, "BIOS_RX_HEAD", "UART RX ring buffer head pointer")
    label_addr(0x00A2, "BIOS_RX_TAIL", "UART RX ring buffer tail pointer")
    label_addr(0x00A5, "BIOS_UART_IBANK", "UART ISR bank")
    label_addr(0x00AE, "BIOS_TX_HEAD", "UART TX ring buffer head pointer")
    label_addr(0x0100, "BIOS_UART_ISR", "UART ISR address (default $3D0E)")
    label_addr(0x0120, "RTC_SIGNATURE", "4-byte RTC init signature (A5 F0 AA 55)")
    label_addr(0x0124, "RTC_YEAR", "RTC Year (00-99)")
    label_addr(0x0125, "RTC_MONTH", "RTC Month (1-12)")
    label_addr(0x0126, "RTC_DAY", "RTC Day (1-31)")
    label_addr(0x0127, "RTC_HOUR", "RTC Hour (0-23)")
    label_addr(0x0128, "RTC_MINUTE", "RTC Minute (0-59)")
    label_addr(0x0129, "RTC_SECOND", "RTC Second (0-59)")

    # NVRAM High Score Vault ($FC60-$FEDF, 10 x 64-byte slots)
    for slot in range(10):
        slot_addr = 0xFC60 + (slot * 0x40)
        label_addr(slot_addr, "NVRAM_HISCORE_SLOT_%d" % slot, "64-byte NVRAM High Score / Save Slot %d" % slot)
    label_addr(0xFEE2, "NVRAM_CAL_YEAR", "4 ASCII/decimal digits YYYY")
    label_addr(0xFEE6, "NVRAM_CAL_MONTH", "2 ASCII/decimal digits MM")

    scan_cart_header()
    print("[GameComMapSetup] Done.")

if __name__ == "__main__":
    main()
