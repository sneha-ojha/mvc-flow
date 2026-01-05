const {getAllUsers,getUserById}=require("../models/userModel");

function listUsers(req,res){
    const users=getAllUsers();
    res.render("users",{users});
}

function showUser(req,res){
    const user=getUserById(req.params.id);
    res.render("userProfile",{user});
}

module.exports={listUsers,showUser};