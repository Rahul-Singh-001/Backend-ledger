const mongoose =require("mongoose")


async function connectDB(){
    try{
    await mongoose.connect(process.env.MONGO_URI)  
    console.log("connected to database"); 
    }
    catch(e){
        console.log("error is :"+e)
        process.exit(1)
    } 
}

module.exports=connectDB