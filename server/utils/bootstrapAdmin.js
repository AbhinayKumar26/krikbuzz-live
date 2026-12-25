const bcrypt = require('bcryptjs');
const User = require('../models/User');

const bootstrapAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'Admin@12345';

  const existing = await User.findOne({ email });
  if (!existing) {
    const passwordHash = await bcrypt.hash(password, 10);
    await User.create({
      name: 'Krikbuzz Admin',
      email,
      passwordHash,
      role: 'admin',
    });
    console.log(`[AUTH] Admin bootstrapped: ${email}`);
  }
};

module.exports = bootstrapAdmin;
