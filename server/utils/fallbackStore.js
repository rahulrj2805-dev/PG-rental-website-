const users = [];

const toPublicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  mobile: user.mobile,
  role: user.role
});

const findUserByMobile = (mobile) => {
  const normalized = String(mobile).trim();
  return users.find((item) => item.mobile === normalized) || null;
};

const findUserById = (id) => {
  return users.find((item) => item._id === id) || null;
};

const createUser = ({ name, email, mobile, password, role }) => {
  const user = {
    _id: `local-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    name: String(name).trim(),
    email: email ? String(email).toLowerCase().trim() : `${String(mobile).trim()}@stayspace.local`,
    mobile: String(mobile).trim(),
    password,
    role: role || "user"
  };

  users.push(user);
  return user;
};

const updateUserPasswordByMobile = ({ mobile, password }) => {
  const user = findUserByMobile(mobile);
  if (!user) return null;
  user.password = password;
  return user;
};

module.exports = {
  createUser,
  findUserByMobile,
  findUserById,
  updateUserPasswordByMobile,
  toPublicUser
};
