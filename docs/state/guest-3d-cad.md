# Checkpoint — Guest 3D theo CAD (2026-12-11)

Spec `docs/specs/guest-3d-chi-tiet-cad.md`, plan `docs/plans/guest-3d-chi-tiet-cad.md` (đã duyệt "Duyệt").
Report `docs/reports/2026-12-11-guest-3d-cad.md`; ảnh `docs/reports/img/guest-3d-cad/<label>/`.
Chụp: `node qa/guest-3d-cad-2026-12/capture.mjs --label <tN> [--only garage]` (cần api 3060 + site 3063).

Xong: Task 0, 1, 2, 3 (flashing 1mm, corner/barge = angle 100x100x1, ridge 150 lap barge, giang = day dai 50x1), 4 (downpipe PVC O100 trang / thep 100x75, cach goc 100; building.downpipe pvc|steel, chip + summary + khoa mau PVC), 5 (mang xoi 150/150/100 t1 + nap dau, mai chia 50, KNOWN-DEVIATIONS dong 83), 6 (walls.ts WALL_SHEET_DEPTH/WALL_SKIRT, goc tuong doi ra 50; FRAME_LINE=100 tu mep slab; EAVE_SIDE=100 tu duong tuong; Shed3D ton xuong -50, tuong dau hoi phu goc). 7 (cot C 200x100x20x2 ve 3 tam, FRAME_Z_INSET=150; girt top-hat 98x100 chan o FRAME_LINE; eave Cee thay hang purlin mai hien; bo hang girt dau hoi tren cung khi >=2 hang; bo gusset; KNOWN-DEVIATIONS dong 84-85; anh t7). 8 (girt-gable-1/2 top-hat song song keo, GABLE_GIRT_TOP=150, khe GABLE_GIRT_STEP=150, slopedGirtRuns cat boi khung cua; mullion khong cat vi girt o dai ngoai cot; anh t8). 9 (RibbedRoof thay hop texture khi ribbedWalls; building.roofProfile? -> ShedConfig.roofProfile, mac dinh preset Corro; chip Roof sheeting + summary; Guest khong co gia nen Q6 khong doi gi; 30x60 ~143 fps; qa perf.mjs; anh t9). 10 (12/12: pnpm typecheck 14/14, pnpm build 9/9, e2e --project guest 5/5; reference 12.6g; KNOWN-DEVIATIONS dong 86 roof profile/khong co Trimdek; 37 anh report deu co). XONG ca plan. Chua commit (cho nguoi dung).
Sau mỗi sửa core: `pnpm --filter @sq/core build` (app dùng dist); viewer3d: `pnpm --filter @sq/viewer3d build`.
Đã commit và push (14/12): 37bc97d CAD, d95d797 girt, 317cd85 toolbar, ff04b6e carport.


17/12 (sau): FOR_DUY muc 4 "2 hang girt cach dinh 150" = 2 XA GO NOC (doi chieu anh Quotec), khong phai girt dau hoi. Da bo girt-gable-1/2 + slopedGirtRuns; hang xa go noc = 2 thanh, tam cach dinh RIDGE_PURLIN_OFFSET=150 doc doc mai. Top-hat dung CAD giu nguyen. KNOWN-DEVIATIONS dong 89 (BOM khong doi). Report docs/reports/2026-12-17-ridge-purlins.md, PDF 2026-12-17-thay-doi-3d.pdf cap nhat. Chua commit.
