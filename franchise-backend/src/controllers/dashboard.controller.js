const Dashboard = require('../models/dashboard.model');

const dashboardController = {
    getSummary: async (req, res) => {
        try {
            const month = req.query.month || new Date().toISOString().slice(0, 7);
            const userId = req.user.id;
            const role = req.user.role;

            const stats = await Dashboard.getGeneralStats(month, userId, role);
            res.status(200).json({ success: true, data: stats });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    getTopStores: async (req, res) => {
        try {
            const month = req.query.month || new Date().toISOString().slice(0, 7);
            const userId = req.user.id;
            const role = req.user.role;

            const topStores = await Dashboard.getTopStores(month, userId, role);
            res.status(200).json({ success: true, data: topStores });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    getMissingReports: async (req, res) => {
        try {
            let { date } = req.query;
            if (!date) {
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);
                date = yesterday.toISOString().split('T')[0];
            }

            const missingStores = await Dashboard.getMissingReports(date);

            res.status(200).json({ 
                success: true, 
                message: `Truy xuất danh sách cửa hàng chưa báo cáo ngày ${date} thành công.`,
                data: {
                    target_date: date,
                    missing_count: missingStores.length,
                    stores: missingStores
                }
            });
        } catch (error) {
            console.error('Lỗi khi truy quét báo cáo thiếu:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // ==========================================
    // API: LẤY CHI TIẾT NỢ ĐỌNG TỪ ĐẦU HỢP ĐỒNG (Đã fix múi giờ)
    // ==========================================
    getDetailedMissingReports: async (req, res) => {
        try {
            const db = require('../config/db.config');

            const [stores] = await db.execute(`
                SELECT s.id, s.name, s.address, c.start_date 
                FROM stores s
                JOIN contracts c ON s.id = c.store_id 
                WHERE c.status = 'Active'
            `);

            // Hàm ép định dạng ngày YYYY-MM-DD chuẩn theo giờ Việt Nam
            const formatLocalYYYYMMDD = (dateObj) => {
                const year = dateObj.getFullYear();
                const month = String(dateObj.getMonth() + 1).padStart(2, '0');
                const day = String(dateObj.getDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
            };

            // Lấy chính xác ngày hôm qua lúc 00:00:00
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);

            const result = [];

            for (const store of stores) {
                const contractStart = new Date(store.start_date);
                contractStart.setHours(0, 0, 0, 0);

                if (contractStart > yesterday) continue;

                // 1. Tạo trục thời gian CHUẨN TỪ NGÀY BẮT ĐẦU -> HÔM QUA
                const expectedDates = [];
                let loopDate = new Date(contractStart);
                while (loopDate <= yesterday) {
                    expectedDates.push(formatLocalYYYYMMDD(loopDate)); // Dùng hàm format local
                    loopDate.setDate(loopDate.getDate() + 1);
                }

                // 2. Lấy dữ liệu ĐÃ NỘP (Dùng >= ngày đầu và <= ngày cuối để lấy đủ)
                const [revenues] = await db.execute(`
                    SELECT DATE_FORMAT(report_date, '%Y-%m-%d') as reported_date 
                    FROM revenues 
                    WHERE store_id = ? AND report_date >= ? AND report_date <= ?
                `, [store.id, expectedDates[0], expectedDates[expectedDates.length - 1]]);

                const submittedDates = new Set(revenues.map(r => r.reported_date));
                
                // 3. Lọc ra ngày nợ
                const missingDates = expectedDates.filter(date => !submittedDates.has(date));

                if (missingDates.length > 0) {
                    result.push({
                        store_id: store.id,
                        store_name: store.name,
                        address: store.address,
                        missing_count: missingDates.length,
                        missing_dates: missingDates.reverse() 
                    });
                }
            }

            result.sort((a, b) => b.missing_count - a.missing_count);

            res.status(200).json({ success: true, data: result });
        } catch (error) {
            console.error("Lỗi getDetailedMissingReports:", error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    sendReminder: async (req, res) => {
        try {
            const { store_id, store_name, date } = req.body;
            if (!store_id || !date) return res.status(400).json({ success: false, message: 'Thiếu thông tin!' });

            const db = require('../config/db.config');
            const nodemailer = require('nodemailer'); 

            const query = `
                SELECT s.franchisee_id, u.email 
                FROM stores s
                JOIN users u ON s.franchisee_id = u.id
                WHERE s.id = ?
            `;
            const [storeRows] = await db.execute(query, [store_id]);
            
            if (storeRows.length > 0) {
                const franchisee_id = storeRows[0].franchisee_id;
                const owner_email = storeRows[0].email; 
                
                await db.execute(
                    'INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)',
                    [franchisee_id, 'Cảnh báo chậm báo cáo ⚠️', `Cơ sở ${store_name} chưa nộp báo cáo doanh thu ngày ${date}. Vui lòng cập nhật ngay!`]
                );

                if (owner_email && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
                    const transporter = nodemailer.createTransport({
                        service: 'gmail',
                        auth: { 
                            user: process.env.EMAIL_USER, 
                            pass: process.env.EMAIL_PASS 
                        }
                    });

                    const mailOptions = {
                        from: `"Hệ thống FranchisePro" <${process.env.EMAIL_USER}>`,
                        to: owner_email,
                        subject: `[QUAN TRỌNG] Nhắc nhở nộp báo cáo doanh thu - ${store_name}`,
                        html: `
                            <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e5e7eb; border-radius: 10px; max-width: 600px;">
                                <h2 style="color: #dc2626; border-bottom: 2px solid #fee2e2; padding-bottom: 10px;">⚠️ Cảnh báo chậm nộp báo cáo</h2>
                                <p style="font-size: 16px;">Chào Chủ cơ sở <b>${store_name}</b>,</p>
                                <p style="font-size: 15px; color: #374151;">Hệ thống ghi nhận cơ sở của bạn <b>chưa khai báo doanh thu</b> cho ngày: <b>${date}</b>.</p>
                                <p style="font-size: 15px; color: #374151;">Việc chậm trễ báo cáo sẽ ảnh hưởng đến quá trình đối soát hóa đơn cuối tháng. Vui lòng truy cập hệ thống và cập nhật số liệu ngay lập tức!</p>
                                <br>
                                <a href="http://localhost:3000/revenues" style="background-color: #2563eb; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: bold;">Truy cập Hệ thống ngay</a>
                                <p style="margin-top: 30px; font-size: 13px; color: #9ca3af;">Email này được gửi tự động, vui lòng không trả lời.</p>
                            </div>
                        `
                    };

                    transporter.sendMail(mailOptions).catch(err => console.error("Lỗi gửi mail:", err));
                }
            }

            res.status(200).json({ success: true, message: `Đã gửi thông báo Notification và Email nhắc nhở đến cơ sở ${store_name}!` });
        } catch (error) {
            console.error('Lỗi khi gửi nhắc nhở:', error);
            res.status(500).json({ success: false, message: 'Lỗi server khi gửi thông báo' });
        }
    },

    getMyNotifications: async (req, res) => {
        try {
            const db = require('../config/db.config');
            const [rows] = await db.execute('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', [req.user.id]);
            res.status(200).json({ success: true, data: rows });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Lỗi lấy thông báo' });
        }
    },

    markNotificationRead: async (req, res) => {
        try {
            const db = require('../config/db.config');
            await db.execute('UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
            res.status(200).json({ success: true });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Lỗi cập nhật' });
        }
    }
};

module.exports = dashboardController;