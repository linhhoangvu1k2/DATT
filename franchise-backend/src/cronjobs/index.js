const cron = require('node-cron');
const db = require('../config/db.config');
const nodemailer = require('nodemailer');

const startCronJobs = () => {
    console.log('⏳ Hệ thống Cronjobs đã được kích hoạt...');

    // 1. Cập nhật trạng thái hợp đồng (Chạy lúc 00:01 mỗi ngày)
    cron.schedule('1 0 * * *', async () => {
        console.log('🔄 Đang kiểm tra và cập nhật trạng thái hợp đồng...');
        try {
            await db.execute(`UPDATE contracts SET status = 'Active' WHERE status = 'Draft' AND start_date <= CURDATE()`);
            await db.execute(`UPDATE contracts SET status = 'Expired' WHERE status = 'Active' AND end_date < CURDATE()`);
            console.log('✅ Đã cập nhật xong trạng thái hợp đồng!');
        } catch (error) {
            console.error('❌ Lỗi cập nhật hợp đồng:', error);
        }
    });

    // 2. Cảnh báo chậm báo cáo doanh thu (Chạy lúc 08:00 sáng mỗi ngày)
    cron.schedule('0 8 * * *', async () => {
        console.log('⚠️ Đang quét các cửa hàng quên báo cáo doanh thu hôm qua...');
        try {
            const query = `
                SELECT s.id, s.name, s.franchisee_id, u.email 
                FROM stores s
                JOIN contracts c ON s.id = c.store_id AND c.status = 'Active'
                JOIN users u ON s.franchisee_id = u.id
                WHERE s.id NOT IN (
                    SELECT store_id FROM revenues WHERE report_date = SUBDATE(CURDATE(), 1)
                )
            `;
            const [missingStores] = await db.execute(query);
            
            if (missingStores.length > 0) {
                console.log(`🚨 Cảnh báo: Có ${missingStores.length} cửa hàng vi phạm. Đang tiến hành gửi phạt...`);
                
                const transporter = nodemailer.createTransport({
                    service: 'gmail',
                    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
                });

                const [admins] = await db.execute('SELECT id FROM users WHERE role = "admin"');

                for (const store of missingStores) {
                    const targetDate = new Date(new Date().setDate(new Date().getDate() - 1)).toISOString().split('T')[0];

                    // A. Bắn chuông cho Chủ cửa hàng
                    await db.execute(
                        'INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)',
                        [store.franchisee_id, 'Cảnh báo vi phạm 🔴', `Cơ sở ${store.name} chưa nộp báo cáo doanh thu ngày ${targetDate}.`]
                    );

                    // B. Bắn chuông cho tất cả Admin
                    for (const admin of admins) {
                        await db.execute(
                            'INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)',
                            [admin.id, 'Cơ sở chậm nộp báo cáo ⚠️', `Hệ thống tự động phát hiện cơ sở ${store.name} bỏ trống báo cáo ngày ${targetDate}.`]
                        );
                    }

                    // C. Tự động gửi Email thật
                    if (store.email && process.env.EMAIL_USER) {
                        transporter.sendMail({
                            from: `"FranchisePro Bot" <${process.env.EMAIL_USER}>`,
                            to: store.email,
                            subject: `[TỰ ĐỘNG] Vi phạm chậm nộp báo cáo - ${store.name}`,
                            html: `
                                <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #fee2e2; border-radius: 10px;">
                                    <h3 style="color: #dc2626;">⚠️ Cảnh báo tự động từ hệ thống</h3>
                                    <p>Hệ thống ghi nhận cơ sở <b>${store.name}</b> chưa nộp báo cáo ngày hôm qua (<b>${targetDate}</b>).</p>
                                    <p>Vui lòng đăng nhập và bổ sung số liệu ngay lập tức để tránh vi phạm quy định hợp đồng!</p>
                                </div>
                            `
                        }).catch(err => console.error(`Lỗi gửi mail cho ${store.email}:`, err));
                    }
                }
                console.log('✅ Đã hoàn tất gửi Thông báo & Email truy quét!');
            } else {
                console.log('✅ Tuyệt vời! 100% cửa hàng đã báo cáo đầy đủ.');
            }
        } catch (error) {
            console.error('❌ Lỗi quét cảnh báo:', error);
        }
    });

    // ====================================================================================
    // THÊM MỚI: 3. TỰ ĐỘNG CHỐT SỔ HÓA ĐƠN THÁNG (Chạy lúc 00:10 ngày mùng 1 hàng tháng)
    // ====================================================================================
    cron.schedule('10 0 1 * *', async () => {
        console.log('🤖 Đang tiến hành chốt sổ tự động cuối tháng...');
        try {
            // Xác định tháng/năm của "tháng trước"
            const today = new Date();
            let targetMonth = today.getMonth(); // getMonth() trả về 0-11
            let targetYear = today.getFullYear();

            if (targetMonth === 0) {
                targetMonth = 12; 
                targetYear -= 1;
            }

            // Định dạng chuỗi YYYY-MM (Ví dụ: 2026-02)
            const billingPeriod = `${targetYear}-${targetMonth.toString().padStart(2, '0')}`;
            console.log(`Tiến hành chốt sổ cho kỳ: ${billingPeriod}`);

            // LẤY THÊM "id" CỦA HỢP ĐỒNG (để gán vào contract_id)
            const [contracts] = await db.execute("SELECT id as contract_id, store_id, fee_percentage FROM contracts WHERE status = 'Active'");

            let countGenerated = 0;

            for (const contract of contracts) {
                const { contract_id, store_id, fee_percentage } = contract;

                // Tính tổng doanh thu tháng trước của cửa hàng này
                const [revResults] = await db.execute(`
                    SELECT SUM(gross_amount) as total_rev 
                    FROM revenues 
                    WHERE store_id = ? AND MONTH(report_date) = ? AND YEAR(report_date) = ?
                `, [store_id, targetMonth, targetYear]);

                const total_revenue = revResults[0].total_rev || 0;
                const fee_amount = (total_revenue * fee_percentage) / 100;

                // Kiểm tra bằng contract_id thay vì store_id
                const [existingInvoice] = await db.execute(`
                    SELECT id FROM invoices WHERE contract_id = ? AND billing_period = ?
                `, [contract_id, billingPeriod]);

                // Sinh hóa đơn nếu chưa có và có doanh thu
                if (existingInvoice.length === 0 && total_revenue > 0) {
                    // INSERT chuẩn theo cấu trúc bảng invoices của bạn
                    await db.execute(`
                        INSERT INTO invoices (contract_id, billing_period, total_revenue, total_fee, status) 
                        VALUES (?, ?, ?, ?, 'Issued')
                    `, [contract_id, billingPeriod, total_revenue, fee_amount]);
                    
                    countGenerated++;

                    // Bắn chuông thông báo
                    const [storeInfo] = await db.execute('SELECT franchisee_id, name FROM stores WHERE id = ?', [store_id]);
                    if (storeInfo.length > 0) {
                        await db.execute(
                            'INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)',
                            [storeInfo[0].franchisee_id, 'Hóa đơn tháng mới 🧾', `Hệ thống đã phát hành hóa đơn nhượng quyền kỳ ${billingPeriod} cho cơ sở ${storeInfo[0].name}. Số tiền: ${new Intl.NumberFormat('vi-VN').format(fee_amount)} VNĐ.`]
                        );
                    }
                }
            }

            console.log(`✅ Đã chốt sổ thành công! Sinh ra ${countGenerated} hóa đơn mới.`);
        } catch (error) {
            console.error('❌ Lỗi quá trình chốt sổ tự động:', error);
        }
    });
};

module.exports = startCronJobs;