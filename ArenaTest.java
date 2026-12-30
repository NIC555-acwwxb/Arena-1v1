import java.util.*;
import net.minecraft.network.protocol.game.ServerboundClientCommandPacket;
import net.minecraft.server.*;
import net.minecraft.server.level.*;
import net.minecraft.server.packs.repository.*;
import net.minecraft.server.permissions.LevelBasedPermissionSet;
import net.minecraft.gametest.framework.GameTestServer;
import net.minecraft.world.level.*;
import net.minecraft.world.level.storage.*;
import net.minecraft.world.level.levelgen.*;
import net.minecraft.world.level.levelgen.presets.*;
import net.minecraft.core.registries.Registries;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Util;

class ArenaTest {
    static GameTestServer server;
    static void run(String command) {
        server.getCommands().performPrefixedCommand(server.createCommandSourceStack(),command);
    }
    static void check(boolean ok,String message) {
        if(!ok) throw new AssertionError(message);
    }
    static int score(String name,String objective) {
        var board=server.getScoreboard();
        var entry=board.getPlayerScoreInfo(net.minecraft.world.scores.ScoreHolder.forNameOnly(name),board.getObjective(objective));
        return entry==null ? -999 : entry.value();
    }
    static void step(){server.getFunctions().tick();}
    static ServerPlayer player(String name) {
        return reconnect(new com.mojang.authlib.GameProfile(UUID.randomUUID(),name));
    }
    // Unlike the default gametest factory, load the pack's additional level stems.
    static GameTestServer create(LevelStorageSource.LevelStorageAccess storage,PackRepository repo)throws Exception {
        repo.reload();
        var packs=new DataPackConfig(List.of("vanilla","file/Arena-26.4.zip"),List.of("minecart_improvements","redstone_experiments","trade_rebalance"));
        var config=new WorldDataConfiguration(packs,net.minecraft.world.flag.FeatureFlags.DEFAULT_FLAGS);
        var init=new WorldLoader.InitConfig(new WorldLoader.PackConfig(repo,config,false,false),net.minecraft.commands.Commands.CommandSelection.DEDICATED,LevelBasedPermissionSet.GAMEMASTER);
        WorldStem stem=WorldLoader.load(init,c->{
            var preset=c.datapackWorldRegistries().lookupOrThrow(Registries.WORLD_PRESET).getOrThrow(WorldPresets.FLAT_ALL_DIMENSIONS).value();
            var dims=preset.createWorldDimensions();
            var baked=dims.bake(c.datapackDimensions().lookupOrThrow(Registries.LEVEL_STEM));
            var settings=new LevelSettings("Test",GameType.SURVIVAL,LevelSettings.DifficultySettings.DEFAULT,true,c.dataConfiguration());
            var d=new PrimaryLevelData(settings,baked.specialWorldProperty(),baked.lifecycle());
            var cookie=new LevelDataAndDimensions.WorldDataAndGenSettings(d,new WorldGenSettings(new WorldOptions(123,false,false),dims));
            return new WorldLoader.DataLoadOutput<>(cookie,baked.dimensionsRegistryAccess());
        },WorldStem::new,Util.backgroundExecutor(),Runnable::run).get();
        var ctor=GameTestServer.class.getDeclaredConstructor(Thread.class,LevelStorageSource.LevelStorageAccess.class,PackRepository.class,WorldStem.class,Optional.class,boolean.class,int.class);
        ctor.setAccessible(true);
        return ctor.newInstance(Thread.currentThread(),storage,repo,stem,Optional.empty(),false,1);
    }


    static void ticks(int count){for(int i=0;i<count;i++) step();}
    static int a(String key){return score("#"+key,"ar");}
    static void host(String cmd){run("execute as Host at @s run function arena:"+cmd);}
    static void trigger(String name,int n){run("execute as "+name+" at @s run trigger arena set "+n);step();}
    static void select(){
        host("red {id:"+score("Red","ar_id")+"}");
        host("blue {id:"+score("Blue","ar_id")+"}");
        host("start");
        check(a("phase")==1,"start "+a("phase")+" checked="+a("checked")+" saved="+a("saved"));
        ticks(101);
        check(a("phase")==2,"go "+a("phase")+" given="+a("given"));
    }
    static ServerPlayer reconnect(com.mojang.authlib.GameProfile gp) {
        var p=new ServerPlayer(server,server.overworld(),gp,ClientInformation.createDefault());
        var con=new net.minecraft.network.Connection(net.minecraft.network.protocol.PacketFlow.SERVERBOUND) {
            @Override public <T extends net.minecraft.network.PacketListener> void setupInboundProtocol(net.minecraft.network.ProtocolInfo<T> info,T listener) {}
            @Override public void setupOutboundProtocol(net.minecraft.network.ProtocolInfo<?> info) {}
        };
        server.getPlayerList().placeNewPlayer(con,p,net.minecraft.server.network.CommonListenerCookie.createInitial(gp,false));
        p.connection.handleAcceptPlayerLoad(new net.minecraft.network.protocol.game.ServerboundPlayerLoadedPacket());
        return p;
    }
    static ServerPlayer respawn(ServerPlayer old){
        var listener=old.connection;
        listener.handleClientCommand(new ServerboundClientCommandPacket(ServerboundClientCommandPacket.Action.PERFORM_RESPAWN));
        listener.handleAcceptPlayerLoad(new net.minecraft.network.protocol.game.ServerboundPlayerLoadedPacket());
        check(listener.hasClientLoaded()&&listener.player!=old,"client respawn");
        return listener.player;
    }
    static void testArena() throws Exception {
        net.minecraft.SharedConstants.tryDetectVersion();
        Bootstrap.bootStrap();
        var access=LevelStorageSource.createDefault(java.nio.file.Path.of(".")).createAccess("Test");
        server=create(access,ServerPacksSource.createPackRepository(access));
        var init=GameTestServer.class.getDeclaredMethod("initServer");
        init.setAccessible(true);init.invoke(server);
        server.getPlayerList().setViewDistance(3);
        server.getPlayerList().setSimulationDistance(3);
        step();
        for(int i=0;i<300&&a("ready")!=1;i++){
            for(var level:server.getAllLevels()){
                level.tick(()->true);
                for(int j=0;j<200&&level.getChunkSource().pollTask();j++){}
            }
            long end=System.nanoTime()+3_000_000;
            server.managedBlock(()->System.nanoTime()>=end);
            step();
        }
        check(a("ready")==1,"vault");
        var h=player("Host");var p=player("Red");var q=player("Blue");var r=player("Next");
        for(int x:new int[]{-1,0})for(int z:new int[]{-1,0})server.overworld().getChunk(x,z);
        run("fill -10 99 -10 10 99 10 stone");
        run("tp @a 0.5 100 5.5");run("gamemode survival @a");run("gamemode adventure Blue");
        run("give Next emerald 14");step();
        host("admin");host("invite");host("set_home");
        run("tp Host -5.5 100 0.5 -90 0");host("set_red");
        run("tp Host 5.5 100 0.5 90 0");host("set_blue");
        run("item replace entity Host hotbar.0 with diamond_sword[custom_name='Arena Blade']");
        run("item replace entity Host armor.head with iron_helmet");
        run("item replace entity Host weapon.offhand with shield");
        host("kit_save");run("data get storage arena:cfg");
        for(int i=0;i<36;i++)q.getInventory().setItem(i,new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.PAPER,i+1));
        run("item replace entity Blue armor.head with diamond_helmet");
        run("item replace entity Blue armor.chest with diamond_chestplate");
        run("item replace entity Blue armor.legs with diamond_leggings");
        run("item replace entity Blue armor.feet with diamond_boots");
        run("item replace entity Blue weapon.offhand with torch 12");
        run("item replace entity Red hotbar.0 with diamond[custom_name='Keep Me'] 23");
        run("experience set Blue 19 levels");run("experience set Blue 7 points");
        trigger("Next",2);trigger("Next",3);check(!r.entityTags().contains("ar.queue"),"leave");
        trigger("Next",2);trigger("Red",2);trigger("Blue",2);
        host("admin");host("start");check(a("phase")==0,"no selection");
        select();
        check(p.getX()==-5.5&&q.getX()==5.5&&p.getYRot()==-90,"spawn");
        check(p.getInventory().getItem(0).getHoverName().getString().equals("Arena Blade")&&!q.getOffhandItem().isEmpty(),"gear");
        check(!q.getItemBySlot(net.minecraft.world.entity.EquipmentSlot.HEAD).isEmpty(),"helmet");
        check(r.getZ()==5.5&&r.entityTags().contains("ar.queue")&&r.getInventory().getItem(0).getCount()==14,"waiting");
        check(h.getX()==5.5&&h.getInventory().getItem(0).getHoverName().getString().equals("Arena Blade"),"host");
        run("kill Blue");step();
        run("data get entity Blue Health");
        check(score("Red","ar_win")==1&&score("Blue","ar_loss")==1,"death "+a("phase")+" win="+score("Red","ar_win")+" loss="+score("Blue","ar_loss"));
        check(score("Blue","ar_pending")==1&&score("Red","ar_pending")==0,"defer "+score("Red","ar_pending")+" back="+a("back")+" diff="+a("diff"));
        check(p.getInventory().getItem(0).getCount()==23&&p.getInventory().getItem(0).getHoverName().getString().equals("Keep Me"),"winner items");
        check(p.getZ()==5.5&&!p.entityTags().contains("ar.queue"),"winner return");
        run("execute if entity @e[type=item] run scoreboard players set #drops ar 1");
        check(a("drops")!=1,"drops "+a("drops"));
        q=respawn(q);
        step();step();
        check(score("Blue","ar_pending")==0&&q.getZ()==5.5,"respawn "+q.position());
        for(int i=0;i<36;i++)check(q.getInventory().getItem(i).getCount()==i+1,"bag slot "+i);
        check(q.getOffhandItem().getCount()==12,"offhand");
        for(var s:List.of(net.minecraft.world.entity.EquipmentSlot.HEAD,net.minecraft.world.entity.EquipmentSlot.CHEST,net.minecraft.world.entity.EquipmentSlot.LEGS,net.minecraft.world.entity.EquipmentSlot.FEET))check(!q.getItemBySlot(s).isEmpty(),"armor "+s);
        check(q.experienceLevel==19&&q.gameMode.getGameModeForPlayer()==GameType.ADVENTURE,"xp and mode "+q.experienceLevel);
        check(!q.entityTags().contains("ar.queue")&&r.entityTags().contains("ar.queue"),"auto leave");
        System.out.println("DEATH + RESPAWN + 41 SLOTS OK");
        host("rank/on");trigger("Red",4);trigger("Red",5);
        check(score("Red","ar_rate")==100&&score("Red","ar_best")==1,"stats");
        host("rank/sidebar");host("rank/off");check(a("rank")==0&&a("side")==0,"toggle");
        run("setblock 5 99 0 chest");
        run("item replace block 5 99 0 container.0 with bow");
        run("item replace block 5 99 0 container.9 with arrow 45");
        run("item replace block 5 99 0 container.22 with iron_helmet");
        run("item replace block 5 99 0 container.26 with golden_apple 3");
        run("tp Host 5.5 99.875 0.5");host("kit_box");run("data get storage arena:cfg kit");
        trigger("Blue",2);trigger("Red",2);select();
        check(p.getInventory().getItem(9).getCount()==45&&p.getOffhandItem().getCount()==3&&!p.getItemBySlot(net.minecraft.world.entity.EquipmentSlot.HEAD).isEmpty(),"chest");
        host("stop");step();
        check(q.getOffhandItem().getCount()==12&&score("Red","ar_win")==1&&score("Blue","ar_loss")==1,"stop");
        trigger("Blue",2);trigger("Red",2);select();
        run("scoreboard players set Red ar_out 1");step();
        check(a("phase")==0&&score("Red","ar_loss")==1&&score("Blue","ar_win")==1&&score("Red","ar_run")==0,"leave statistic");
        check(score("Red","ar_pending")==0&&score("Blue","ar_pending")==0,"reconnect");
        run("data get storage arena:bags");
        System.out.println("CHEST + STOP + LEAVE + RANKING OK");
        trigger("Red",2);trigger("Blue",2);select();
        var profile=p.getGameProfile();
        server.getPlayerList().remove(p);step();
        check(a("phase")==0&&score("Blue","ar_win")==2,"offline forfeit");
        trigger("Host",2);
        host("red {id:"+score("Next","ar_id")+"}");host("blue {id:"+score("Host","ar_id")+"}");host("start");ticks(101);
        check(a("phase")==2,"next match");
        p=reconnect(profile);step();step();
        check(p.getZ()==5.5&&p.getInventory().getItem(0).getCount()==23&&score("Red","ar_loss")==2&&a("phase")==2,"real reconnect "+p.position()+" "+score("Red","ar_loss"));
        run("kill Host");run("kill Next");step();
        check(a("phase")==0&&score("Host","ar_loss")==-999&&score("Next","ar_win")==-999&&score("Next","ar_loss")==-999&&score("Host","ar_win")==-999,"draw");
        System.out.println("REAL RECONNECT DURING NEXT ROUND + DRAW OK");
        h=respawn(h); r=respawn(r);step();
        check(r.getInventory().getItem(0).getCount()==14&&h.getInventory().getItem(0).getHoverName().getString().equals("Arena Blade"),"draw return");
        trigger("Red",2);trigger("Blue",2);select();
        run("kill Blue");step();
        check(a("phase")==0&&score("Blue","ar_loss")==2,"death after earlier respawn");
        q=respawn(q);step();
        check(q.getOffhandItem().getCount()==12&&q.getInventory().getItem(35).getCount()==36,"second respawn");
        System.out.println("REPEATED RESPAWN OK");
        server.close();
    }
    public static void main(String[] args){
        try{testArena();System.out.println("ARENA TEST OK");System.exit(0);}
        catch(Throwable e){e.printStackTrace();System.exit(1);}
    }
}
