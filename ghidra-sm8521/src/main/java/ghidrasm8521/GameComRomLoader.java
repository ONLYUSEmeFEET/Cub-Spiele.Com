package ghidrasm8521;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

import ghidra.app.util.bin.ByteProvider;
import ghidra.app.util.importer.MessageLog;
import ghidra.app.util.opinion.AbstractLibrarySupportLoader;
import ghidra.app.util.opinion.LoadSpec;
import ghidra.program.flatapi.FlatProgramAPI;
import ghidra.program.model.address.Address;
import ghidra.program.model.lang.LanguageCompilerSpecPair;
import ghidra.program.model.listing.CommentType;
import ghidra.program.model.listing.Program;
import ghidra.program.model.mem.Memory;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.symbol.SourceType;
import ghidra.util.exception.CancelledException;
import ghidra.util.task.TaskMonitor;

/**
 * Automatic Ghidra Loader for Tiger Game.Com (Sharp SM8521) Cartridge ROMs (.tgc/.bin/.rom),
 * External System ROM (external.bin, 256KB), and Internal BIOS (internal.bin, 4KB).
 */
public class GameComRomLoader extends AbstractLibrarySupportLoader {

    private static final String LANG_ID = "SM8521:BE:16:default";
    private static final String COMPILER_ID = "default";
    private static final int BANK_SIZE = 0x2000;
    private static final byte[] TIGER_SIG = "TigerDMGC".getBytes(StandardCharsets.US_ASCII);

    private enum RomKind {
        NONE,
        INTERNAL_BIOS,
        EXTERNAL_BIOS,
        CARTRIDGE
    }

    private static class DetectionResult {
        RomKind kind = RomKind.NONE;
        long headerOffset = -1;
    }

    @Override
    public String getName() {
        return "Tiger Game.Com ROM / BIOS (SM8521)";
    }

    private boolean matchesBytes(ByteProvider provider, long offset, byte[] pattern) throws IOException {
        if (offset < 0 || offset + pattern.length > provider.length()) {
            return false;
        }
        byte[] slice = provider.readBytes(offset, pattern.length);
        for (int i = 0; i < pattern.length; i++) {
            if (slice[i] != pattern[i]) {
                return false;
            }
        }
        return true;
    }

    private DetectionResult detect(ByteProvider provider) throws IOException {
        DetectionResult res = new DetectionResult();
        long len = provider.length();

        // 1. Internal 4KB BIOS (internal.bin): NOP NOP NOP DI MOV PS0,#0 at $0020
        if (len == 0x1000) {
            byte[] internalSig = new byte[] { (byte) 0xFF, (byte) 0xFF, (byte) 0xFF, (byte) 0xFE, 0x2E, 0x00 };
            if (matchesBytes(provider, 0x0020, internalSig)) {
                res.kind = RomKind.INTERNAL_BIOS;
                res.headerOffset = 0;
                return res;
            }
        }

        // 2. External 256KB System ROM (external.bin): "TigerDMGC" at Bank 2 + $002F (file offset 0x402F)
        if (len == 0x40000 && matchesBytes(provider, 0x402F, TIGER_SIG)) {
            res.kind = RomKind.EXTERNAL_BIOS;
            res.headerOffset = 0x4000;
            return res;
        }

        // 3. Cartridge ROM (.tgc / .bin / .rom): probe standard BIOS offsets first, then every 8KB bank
        long[] probeOffsets = new long[] { 0x40000, 0x80000, 0x100000, 0x00000 };
        for (long off : probeOffsets) {
            if (matchesBytes(provider, off + 0x05, TIGER_SIG)) {
                res.kind = RomKind.CARTRIDGE;
                res.headerOffset = off;
                return res;
            }
        }
        for (long off = 0; off + 0x20 <= len; off += BANK_SIZE) {
            if (matchesBytes(provider, off + 0x05, TIGER_SIG)) {
                res.kind = RomKind.CARTRIDGE;
                res.headerOffset = off;
                return res;
            }
        }

        return res;
    }

    @Override
    public Collection<LoadSpec> findSupportedLoadSpecs(ByteProvider provider) throws IOException {
        List<LoadSpec> loadSpecs = new ArrayList<>();
        DetectionResult det = detect(provider);
        if (det.kind != RomKind.NONE) {
            loadSpecs.add(new LoadSpec(this, 0, new LanguageCompilerSpecPair(LANG_ID, COMPILER_ID), true));
        }
        return loadSpecs;
    }

    private MemoryBlock createBankBlock(
            Memory mem,
            String name,
            Address startAddr,
            byte[] data,
            boolean overlay,
            String comment,
            TaskMonitor monitor) throws Exception {
        MemoryBlock block = mem.createInitializedBlock(
                name,
                startAddr,
                new ByteArrayInputStream(data),
                data.length,
                monitor,
                overlay);
        block.setRead(true);
        block.setWrite(false);
        block.setExecute(true);
        if (comment != null) {
            block.setComment(comment);
        }
        return block;
    }

    private boolean isAllSameByte(byte[] data, byte val) {
        for (byte b : data) {
            if (b != val) {
                return false;
            }
        }
        return true;
    }

    @Override
    protected void load(Program program, ImporterSettings settings) throws CancelledException, IOException {
        ByteProvider provider = settings.provider();
        TaskMonitor monitor = settings.monitor();
        MessageLog log = settings.log();

        DetectionResult det = detect(provider);
        Memory mem = program.getMemory();
        FlatProgramAPI fpa = new FlatProgramAPI(program, monitor);

        try {
            if (det.kind == RomKind.INTERNAL_BIOS) {
                byte[] bios = provider.readBytes(0, 0x1000);
                createBankBlock(mem, "INTERNAL_BIOS", fpa.toAddr(0x1000), bios, false,
                        "Tiger Game.Com 4KB Internal BIOS ($1000-$1FFF)", monitor);
                fpa.addEntryPoint(fpa.toAddr(0x1020));
                log.appendMsg("Loaded Tiger Game.Com Internal BIOS (4KB) at $1000-$1FFF.");
                return;
            }

            if (det.kind == RomKind.EXTERNAL_BIOS) {
                int numBanks = (int) (provider.length() / BANK_SIZE);
                // Map the initial boot banks matching internal.bin RESET_ENTRY (MMU1=2, MMU2=4, MMU4=3)
                createBankBlock(mem, "EXT_BIOS_BANK_02", fpa.toAddr(0x2000),
                        provider.readBytes(2L * BANK_SIZE, BANK_SIZE), false,
                        "External BIOS Bank 02 (file 0x04000, mapped to MMU1 $2000 on boot)", monitor);
                createBankBlock(mem, "EXT_BIOS_BANK_04", fpa.toAddr(0x4000),
                        provider.readBytes(4L * BANK_SIZE, BANK_SIZE), false,
                        "External BIOS Bank 04 (file 0x08000, mapped to MMU2 $4000 on boot)", monitor);
                createBankBlock(mem, "EXT_BIOS_BANK_03", fpa.toAddr(0x8000),
                        provider.readBytes(3L * BANK_SIZE, BANK_SIZE), false,
                        "External BIOS Bank 03 (file 0x06000, mapped to MMU4 $8000 on boot)", monitor);

                // Map all remaining 8KB banks as overlays at $2000
                for (int bank = 0; bank < numBanks; bank++) {
                    if (bank == 2 || bank == 3 || bank == 4) {
                        continue;
                    }
                    monitor.checkCancelled();
                    long fileOff = (long) bank * BANK_SIZE;
                    byte[] bankData = provider.readBytes(fileOff, BANK_SIZE);
                    createBankBlock(mem, String.format("EXT_BIOS_BANK_%02X", bank), fpa.toAddr(0x2000),
                            bankData, true,
                            String.format("External BIOS Bank $%02X (file 0x%05X)", bank, fileOff), monitor);
                }

                Address entry = fpa.toAddr(0x2054);
                program.getSymbolTable().createLabel(entry, "EXT_BIOS_ENTRY", SourceType.IMPORTED);
                fpa.addEntryPoint(entry);
                log.appendMsg("Loaded Tiger Game.Com External System ROM (256KB, 32 banks).");
                return;
            }

            if (det.kind == RomKind.CARTRIDGE) {
                long len = provider.length();
                long hdrOff = det.headerOffset;
                int hdrBankIdx = (int) (hdrOff / BANK_SIZE);
                int totalBanks = (int) ((len + BANK_SIZE - 1) / BANK_SIZE);

                byte[] hdr = provider.readBytes(hdrOff, 0x20);
                int bootMmuBank = hdr[0x01] & 0xFF;
                int entryAddrVal = ((hdr[0x02] & 0xFF) << 8) | (hdr[0x03] & 0xFF);
                int slotFlags = hdr[0x04] & 0xFF;
                String title = new String(hdr, 0x11, 9, StandardCharsets.US_ASCII).replace('\0', ' ').trim();
                int gameId = ((hdr[0x1A] & 0xFF) << 8) | (hdr[0x1B] & 0xFF);

                // Choose primary window matching entryAddrVal (default $4000 = MMU2 window)
                int bootWindow = (entryAddrVal >= 0x2000 && entryAddrVal < 0xA000)
                        ? (entryAddrVal & 0xE000)
                        : 0x4000;

                // Map header / boot bank as primary non-overlay block
                int bootReadLen = (int) Math.min(BANK_SIZE, len - hdrOff);
                byte[] bootBankData = provider.readBytes(hdrOff, bootReadLen);
                String bootName = String.format("CART_BANK_%02X_BOOT", bootMmuBank);
                createBankBlock(mem, bootName, fpa.toAddr(bootWindow), bootBankData, false,
                        String.format("Cartridge Boot Bank (MMU $%02X, file 0x%06X)", bootMmuBank, hdrOff), monitor);

                // Annotate header & entry point
                Address hdrAddr = fpa.toAddr(bootWindow);
                program.getSymbolTable().createLabel(hdrAddr, "TIGER_DMGC_HEADER", SourceType.IMPORTED);
                program.getListing().setComment(hdrAddr, CommentType.PLATE,
                        String.format("Tiger Game.Com Cartridge Header\nTitle: %s\nGame ID: $%04X\nBoot MMU Bank: $%02X (file 0x%06X)\nEntry Point: $%04X\nSlot Flags: $%02X\nROM Size: %d bytes (%d banks)",
                                title.isEmpty() ? "(Untitled)" : title,
                                gameId, bootMmuBank, hdrOff, entryAddrVal, slotFlags, len, totalBanks));

                if (entryAddrVal >= bootWindow && entryAddrVal < bootWindow + bootReadLen) {
                    Address entryAddr = fpa.toAddr(entryAddrVal);
                    program.getSymbolTable().createLabel(entryAddr, "CART_ENTRY", SourceType.IMPORTED);
                    fpa.addEntryPoint(entryAddr);
                }

                // Map every remaining non-blank 8KB bank as an overlay at $4000
                int overlaysCreated = 0;
                int blankSkipped = 0;
                for (int bank = 0; bank < totalBanks; bank++) {
                    if (bank == hdrBankIdx) {
                        continue;
                    }
                    monitor.checkCancelled();
                    long fileOff = (long) bank * BANK_SIZE;
                    int readLen = (int) Math.min(BANK_SIZE, len - fileOff);
                    byte[] bankData = provider.readBytes(fileOff, readLen);
                    if (isAllSameByte(bankData, (byte) 0xFF) || isAllSameByte(bankData, (byte) 0x00)) {
                        blankSkipped++;
                        continue;
                    }
                    String bankName = String.format("CART_BANK_%02X", bank);
                    createBankBlock(mem, bankName, fpa.toAddr(bootWindow), bankData, true,
                            String.format("Cartridge Bank $%02X (file 0x%06X)", bank, fileOff), monitor);
                    overlaysCreated++;
                }

                log.appendMsg(String.format(
                        "Loaded Tiger Game.Com Cartridge '%s' (Game ID $%04X, Entry $%04X): 1 boot bank + %d overlay banks (%d blank banks skipped).",
                        title, gameId, entryAddrVal, overlaysCreated, blankSkipped));
            }
        } catch (CancelledException e) {
            throw e;
        } catch (Exception e) {
            log.appendException(e);
            throw new IOException("Failed to load Tiger Game.Com ROM: " + e.getMessage(), e);
        }
    }
}
