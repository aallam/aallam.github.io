---
title: "Debian Chroot in Ubuntu"
layout: post
date: 2016-06-11 20:51
description: "Step-by-step guide to setting up a Debian chroot environment in Ubuntu using Debootstrap for Debian package development and testing."
image: /assets/images/blog/chroot-debian.png
tag:
- Debian
- Ubuntu
- GSOC
blog: true
archived: true
---

In order to develop and package for Debian, a testing environment is required, that's why I've setup a Debian [chroot][3] environment in my computer (Ubuntu) using Debootstrap.

<div class="text-center">
<img src="/assets/images/blog/chroot-debian.png" alt="Chroot using Debootstrap Simplified Diagram">
<figcaption class="caption">Chroot using Debootstrap Simplified Diagram</figcaption>
</div>

To do this I've run the following commands:
```bash legacy-highlight
$ sudo apt-get install schroot dchroot debootstrap
$ sudo debootstrap sid /sid-root http://httpredir.debian.org/debian/
```
Then I appended to the file `/etc/fstab` the following lines:
```text legacy-highlight
/home             /sid-root/home                none    bind            0       0
/opt              /sid-root/opt                 none    bind            0       0
/tmp              /sid-root/tmp                 none    bind            0       0
/dev              /sid-root/dev                 none    bind            0       0
proc-chroot       /sid-root/proc                proc    defaults        0       0
devpts-chroot     /sid-root/dev/pts	        devpts  defaults        0       0
binfmt_misc	  /sid-root/proc/sys/fs/binfmt_misc  binfmt_misc rw,nosuid,nodev,noexec,relatime 0 0
sysfs		  /sid-root/sys                 sysfs   rw,nosuid,nodev,noexec,relatime  0  0
```
```bash legacy-highlight
$ mount -a
```
To the file `/etc/schroot/schroot.conf` I appended:
```text legacy-highlight
[sid-root]
description=Debian sid
directory=/sid-root
aliases=default
users=mouaad
```
And finaly :
```bash legacy-highlight
$ sudo su -c 'echo "stretch /sid-root" > /etc/dchroot.conf'
```

Now to change to chroot, simply type:
```bash legacy-highlight
$ dchroot #sudo chroot for root
```

Now that I am in the chroot I've run the following commands to setup the environment for packaging:
```bash legacy-highlight
$ apt-get update
$ apt-get install debconf devscripts gnupg
$ apt-get install locales
$ locale-gen
```

And finally, the debian chroot environment is ready!

####  Sources:
* [https://wiki.debian.org/Debootstrap][1]
* [https://wiki.ubuntu.com/DebootstrapChroot][2]

[1]: https://wiki.debian.org/Debootstrap
[2]: https://wiki.ubuntu.com/DebootstrapChroot
[3]: https://en.wikipedia.org/wiki/Chroot
