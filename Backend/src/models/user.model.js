const mongoose=require("mongoose")
const bcrypt=require("bcrypt")
const userSchema=new mongoose.Schema({
    email:{
        type:String,
        required:[true,"Email id is needed of user"],
        lowercase:true,
        trim:true,
        match:[
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Please enter a valid email address.'
       ],
       unique:[true,"Email already exist"]
    },
    name:{
        type:String,
        required:[true,"Username is required"],
        
    },
    password:{
        type:String,
        required:[true,"password should be required"],
        minlength:[6,"password should contain more than 6 characters"],
        select:false
    },
    systemUser:{
        type:Boolean,
        default:false,
        immutable:true,
        select:false
    }

},{
    timestamps:true
})
userSchema.pre("save",async function(){

    if(!this.isModified("password")){
        return 
    }
    const hash=await bcrypt.hash(this.password,10)
    this.password=hash
    return 
})

userSchema.methods.comparePassword=async function (password){
    return await bcrypt.compare(password,this.password)
}
const userModel=mongoose.model("user",userSchema)
module.exports=userModel